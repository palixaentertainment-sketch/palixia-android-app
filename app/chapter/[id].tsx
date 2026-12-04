import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import { supabase } from "../../lib/supabase";

type Chapter = { id: string; book_id: string; chapter_number: number; title: string; content: string | null; status: string; is_free?: boolean };
type Book = { id: string; title: string; author_id: string; status: string };

const PURPLE = "#6D28D9";
const CAMPUS_GIST_ID = "844c0448-6cf3-45bd-a7c1-1aa8d1f6305c";

function toReadableParagraphs(raw: string | null) {
  if (!raw) return [];
  const normalized = raw
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n\n")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
  return normalized.split(/\n\s*\n|\n/).map(p => p.replace(/[ \t]+/g, " ").trim()).filter(Boolean);
}

export default function ChapterReader() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const lastSaved = useRef(-1);
  const restored = useRef(false);
  const saveBusy = useRef(false);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [book, setBook] = useState<Book | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState(18);
  const [lineHeight, setLineHeight] = useState(1.8);
  const [dark, setDark] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [showChapters, setShowChapters] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [progress, setProgress] = useState(0);
  const [chapterProgress, setChapterProgress] = useState(0);
  const [savedProgress, setSavedProgress] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem("palixia-reader-settings");
        if (!alive || !raw) return;
        const settings = JSON.parse(raw);
        if (typeof settings.fontSize === "number") setFontSize(Math.min(25, Math.max(15, settings.fontSize)));
        if ([1.55, 1.8, 2].includes(settings.lineHeight)) setLineHeight(settings.lineHeight);
        if (typeof settings.dark === "boolean") setDark(settings.dark);
      } catch {}
    })();
    return () => { alive = false; };
  }, []);

  const saveSettings = useCallback((next: { fontSize?: number; lineHeight?: number; dark?: boolean }) => {
    AsyncStorage.getItem("palixia-reader-settings").then(raw => {
      const old = raw ? JSON.parse(raw) : {};
      return AsyncStorage.setItem("palixia-reader-settings", JSON.stringify({ ...old, ...next }));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    setLoading(true);
    setChapter(null);
    setBook(null);
    setChapters([]);
    setProgress(0);
    setChapterProgress(0);
    restored.current = false;
    lastSaved.current = -1;
    (async () => {
      const [{ data: auth }, { data: row, error }] = await Promise.all([
        supabase.auth.getUser(),
        supabase.from("chapters")
          .select("id,book_id,chapter_number,title,content,status,is_free,book:books!chapters_book_id_fkey(id,title,author_id,status)")
          .eq("id", id).maybeSingle()
      ]);
      if (!alive) return;
      setUserId(auth.user?.id ?? null);
      if (error || !row || !row.book) { setLoading(false); return; }
      const parent = Array.isArray(row.book) ? row.book[0] : row.book;
      const current: Chapter = { id: row.id, book_id: row.book_id, chapter_number: row.chapter_number, title: row.title, content: row.content, status: row.status, is_free: row.is_free };
      setChapter(current);
      setBook(parent as Book);
      const { data: siblingRows } = await supabase.from("chapters")
        .select("id,book_id,chapter_number,title,content,status,is_free")
        .eq("book_id", row.book_id).eq("status", "published").order("chapter_number", { ascending: true });
      if (!alive) return;
      const available = (siblingRows || []) as Chapter[];
      setChapters(available);
      if (auth.user) {
        const [mark, saved] = await Promise.all([
          supabase.from("bookmarks").select("id").eq("user_id", auth.user.id).eq("chapter_id", id).maybeSingle(),
          supabase.from("reading_progress").select("chapter_id,progress").eq("user_id", auth.user.id).eq("book_id", row.book_id).maybeSingle()
        ]);
        if (!alive) return;
        setBookmarked(Boolean(mark.data));
        if (saved.data) {
          const bookPercent = saved.data.progress || 0;
          setSavedProgress(bookPercent);
          if (saved.data.chapter_id === id && available.length) {
            const localPercent = Math.max(0, Math.min(100, Math.round((bookPercent / 100 * available.length - available.findIndex(item => item.id === id)) * 100)));
            setChapterProgress(localPercent);
          }
        }
      }
      setLoading(false);
    })().catch(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [id]);

  const index = useMemo(() => chapters.findIndex(item => item.id === chapter?.id), [chapters, chapter]);
  const previous = index > 0 ? chapters[index - 1] : null;
  const next = index >= 0 && index < chapters.length - 1 ? chapters[index + 1] : null;
  const paragraphs = useMemo(() => toReadableParagraphs(chapter?.content ?? null), [chapter?.content]);
  const isCampusGist = book?.id === CAMPUS_GIST_ID;
  const needsAccount = !userId && (isCampusGist || (chapter?.chapter_number ?? 1) > 3);
  const overallProgress = chapters.length && index >= 0
    ? Math.min(100, Math.round(((index + chapterProgress / 100) / chapters.length) * 100))
    : progress;

  const persistProgress = useCallback(async (value: number) => {
    if (!userId || !book || !chapter || index < 0 || chapter.status !== "published" || saveBusy.current) return;
    if (Math.abs(value - lastSaved.current) < 4 && value !== 100) return;
    saveBusy.current = true;
    const bookValue = Math.min(100, Math.round(((index + value / 100) / Math.max(1, chapters.length)) * 100));
    const { error } = await supabase.from("reading_progress").upsert({
      user_id: userId, book_id: book.id, chapter_id: chapter.id,
      progress: bookValue, updated_at: new Date().toISOString()
    }, { onConflict: "user_id,book_id" });
    if (!error) {
      lastSaved.current = value;
      setProgress(bookValue);
      setSavedProgress(bookValue);
    }
    saveBusy.current = false;
  }, [userId, book, chapter, index, chapters.length]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const max = Math.max(1, contentSize.height - layoutMeasurement.height);
    const value = Math.min(100, Math.max(0, Math.round(contentOffset.y / max * 100)));
    setChapterProgress(value);
    setProgress(value);
  };

  const finishScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const max = Math.max(1, contentSize.height - layoutMeasurement.height);
    const value = Math.min(100, Math.max(0, Math.round(contentOffset.y / max * 100)));
    void persistProgress(value);
  };

  async function toggleBookmark() {
    if (!userId) {
      router.push({ pathname: "/sign-in", params: { returnTo: "/chapter/" + id } });
      return;
    }
    if (!chapter || !book) return;
    if (bookmarked) {
      const { error } = await supabase.from("bookmarks").delete().eq("user_id", userId).eq("chapter_id", chapter.id);
      if (error) Alert.alert("Could not remove bookmark", error.message);
      else setBookmarked(false);
    } else {
      const { error } = await supabase.from("bookmarks").insert({ user_id: userId, book_id: book.id, chapter_id: chapter.id });
      if (error) Alert.alert("Could not bookmark chapter", error.message);
      else setBookmarked(true);
    }
  }

  async function saveOffline() {
    if (!chapter || !book) return;
    try {
      const key = "palixia-offline-chapters-v1";
      const raw = await AsyncStorage.getItem(key);
      const existing = raw ? JSON.parse(raw) : [];
      const next = [{ id: chapter.id, bookId: book.id, bookTitle: book.title, chapterNumber: chapter.chapter_number, title: chapter.title, content: chapter.content || "", cachedAt: new Date().toISOString() }, ...existing.filter((item: any) => item.id !== chapter.id)];
      await AsyncStorage.setItem(key, JSON.stringify(next));
      Alert.alert("Saved for offline reading", "This chapter is now available in your Offline library.");
    } catch {
      Alert.alert("Could not save chapter", "Please check your device storage and try again.");
    }
  }

  function openChapter(item: Chapter) {
    setShowChapters(false);
    router.replace({ pathname: "/chapter/[id]", params: { id: item.id } });
  }

  const bg = dark ? "#17121F" : "#FFFFFF";
  const fg = dark ? "#F5F0FA" : "#1B1033";
  const muted = dark ? "#BEB2CC" : "#655B80";
  const line = dark ? "#40334F" : "#E7DEFA";

  if (loading) return <View style={[s.screen, { backgroundColor: bg, justifyContent: "center" }]}><ActivityIndicator color={PURPLE} size="large" /><Text style={[s.loadingText, { color: muted }]}>Preparing your reading space…</Text></View>;
  if (!chapter || !book) return <View style={[s.screen, { backgroundColor: bg, padding: 24 }]}><Text style={[s.title, { color: fg }]}>Chapter unavailable</Text><Text style={[s.subtle, { color: muted }]}>This chapter may have been removed or is no longer published.</Text><Pressable onPress={() => router.back()} style={s.primary}><Text style={s.primaryText}>Go back</Text></Pressable></View>;
  if (needsAccount) return <View style={[s.screen, s.gate, { backgroundColor: dark ? "#21182E" : "#FAF8FF" }]}><View style={[s.gateCard, { backgroundColor: bg, borderColor: line }]}><Text style={s.eyebrow}>PALIXIA · FREE TO JOIN</Text><Text style={[s.gateTitle, { color: fg }]}>{isCampusGist ? "The gist doesn’t stop here." : "Enjoying the story?"}</Text><Text style={[s.subtle, { color: muted }]}>{isCampusGist ? "Create a free Palixia account to read Campus Gist and uncover what happens next." : "You’ve reached the end of the free preview. Create a free account to continue reading and keep your reading progress in sync."}</Text><Pressable onPress={() => router.push({ pathname: "/sign-in", params: { returnTo: "/chapter/" + id } })} style={s.primary}><Text style={s.primaryText}>Sign in or create account</Text></Pressable><Pressable onPress={() => router.push("/(tabs)")} style={s.secondary}><Text style={s.secondaryText}>Maybe later</Text></Pressable></View></View>;

  return <View style={[s.screen, { backgroundColor: bg }]}>
    <View style={[s.header, { backgroundColor: bg, borderBottomColor: line }]}>
      <Pressable onPress={() => router.push("/book/" + book.id)} hitSlop={10} style={s.headerSide}><Text style={s.headerAction}>‹ Exit</Text></Pressable>
      <Pressable style={s.headerCenter} onPress={() => setShowChapters(v => !v)}>
        <Text numberOfLines={1} style={[s.bookName, { color: fg }]}>{book.title}</Text>
        <Text style={[s.headerMeta, { color: muted }]}>Chapter {chapter.chapter_number} · {overallProgress}% of book · tap for contents</Text>
      </Pressable>
      <Pressable onPress={() => setFocusMode(v => !v)} style={s.headerSide}><Text style={s.headerAction}>{focusMode ? "Exit focus" : "Focus"}</Text></Pressable>
    </View>
    <View style={[s.progressTrack, { backgroundColor: line }]}><View style={[s.progressFill, { width: `${chapters.length ? overallProgress : chapterProgress}%` as `${number}%` }]} /></View>
    {!focusMode && <View style={[s.toolbar, { borderBottomColor: line }]}>
      <Pressable onPress={() => setFontSize(v => { const n = Math.max(15, v - 1); saveSettings({ fontSize: n }); return n; })} style={s.tool}><Text style={s.toolText}>A−</Text></Pressable>
      <Text style={[s.toolLabel, { color: muted }]}>{fontSize} pt</Text>
      <Pressable onPress={() => setFontSize(v => { const n = Math.min(25, v + 1); saveSettings({ fontSize: n }); return n; })} style={s.tool}><Text style={s.toolText}>A+</Text></Pressable>
      <View style={s.toolDivider} />
      <Pressable onPress={() => setLineHeight(v => { const n = v === 1.55 ? 1.8 : v === 1.8 ? 2 : 1.55; saveSettings({ lineHeight: n }); return n; })} style={s.tool}><Text style={s.toolText}>Spacing</Text></Pressable>
      <View style={{ flex: 1 }} />
      <Pressable onPress={saveOffline} style={s.bookmark}><Text style={s.bookmarkText}>↓ Offline</Text></Pressable><Pressable onPress={toggleBookmark} style={s.bookmark}><Text style={s.bookmarkText}>{bookmarked ? "♥ Saved" : "♡ Save"}</Text></Pressable>
    </View>}
    {showChapters && <View style={[s.chapterPanel, { backgroundColor: bg, borderColor: line }]}><View style={s.panelHeading}><Text style={[s.panelTitle, { color: fg }]}>Chapters</Text><Pressable onPress={() => setShowChapters(false)}><Text style={s.headerAction}>Close ×</Text></Pressable></View><ScrollView style={{ maxHeight: 260 }} nestedScrollEnabled>{chapters.map(item => <Pressable key={item.id} onPress={() => openChapter(item)} style={[s.chapterRow, { borderBottomColor: line }, item.id === chapter.id && s.chapterCurrent]}><Text style={[s.chapterNumber, { color: PURPLE }]}>{String(item.chapter_number).padStart(2, "0")}</Text><Text numberOfLines={1} style={[s.chapterRowTitle, { color: fg }]}>{item.title}</Text>{item.id === chapter.id && <Text style={s.readingNow}>READING</Text>}</Pressable>)}</ScrollView></View>}
    <ScrollView ref={scrollRef} key={chapter.id} contentContainerStyle={s.readContent} onScroll={handleScroll} onScrollEndDrag={finishScroll} onMomentumScrollEnd={finishScroll} scrollEventThrottle={250} onContentSizeChange={(w, h) => { if (!restored.current && userId && chapterProgress > 0 && chapterProgress < 100) { restored.current = true; scrollRef.current?.scrollTo({ y: Math.max(0, h - 650) * chapterProgress / 100, animated: false }); } }}>
      <Text style={s.eyebrow}>CHAPTER {chapter.chapter_number}</Text>
      <Text style={[s.chapterTitle, { color: fg }]}>{chapter.title}</Text>
      <View style={[s.rule, { backgroundColor: line }]} />
      {paragraphs.length ? paragraphs.map((paragraph, i) => <Text selectable key={i} style={[s.paragraph, { color: fg, fontSize, lineHeight: fontSize * lineHeight }]}>{paragraph}</Text>) : <Text style={[s.subtle, { color: muted }]}>This chapter has no text yet.</Text>}
      <Text style={[s.endText, { color: muted }]}>— End of chapter —</Text>
      <View style={s.navigation}>
        {previous ? <Pressable onPress={() => openChapter(previous)} style={[s.navButton, { borderColor: line }]}><Text style={s.navLabel}>‹ Previous</Text><Text numberOfLines={1} style={[s.navTitle, { color: fg }]}>{previous.title}</Text></Pressable> : <View style={s.navSpacer} />}
        {next ? <Pressable onPress={() => { void persistProgress(100); openChapter(next); }} style={s.nextButton}><Text style={s.nextLabel}>NEXT CHAPTER →</Text><Text numberOfLines={1} style={s.nextTitle}>{next.title}</Text></Pressable> : <Pressable onPress={() => router.push("/book/" + book.id)} style={[s.navButton, { borderColor: line }]}><Text style={s.navLabel}>FINISHED?</Text><Text style={[s.navTitle, { color: fg }]}>Back to book</Text></Pressable>}
      </View>
      <Text style={[s.syncNote, { color: muted }]}>{userId ? "Your reading progress is saved to your Palixia account." : "Sign in to keep your reading progress across devices."}</Text>
    </ScrollView>
  </View>;
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  header: { minHeight: 66, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", borderBottomWidth: 1, gap: 8 },
  headerSide: { minWidth: 48, minHeight: 44, justifyContent: "center" },
  headerAction: { color: PURPLE, fontSize: 12, fontWeight: "800" },
  headerCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
  bookName: { fontSize: 12, fontWeight: "800", maxWidth: "100%" },
  headerMeta: { fontSize: 9, marginTop: 3 },
  progressTrack: { height: 3 },
  progressFill: { height: 3, backgroundColor: PURPLE },
  toolbar: { minHeight: 54, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 9, borderBottomWidth: 1 },
  tool: { minWidth: 38, minHeight: 38, paddingHorizontal: 8, alignItems: "center", justifyContent: "center", borderRadius: 7, backgroundColor: "#F1EBFC" },
  toolText: { color: PURPLE, fontSize: 12, fontWeight: "800" },
  toolLabel: { fontSize: 9 },
  toolDivider: { width: 1, height: 24, backgroundColor: "#E7DEFA", marginHorizontal: 2 },
  bookmark: { minHeight: 38, justifyContent: "center", paddingHorizontal: 10 },
  bookmarkText: { color: PURPLE, fontSize: 11, fontWeight: "800" },
  readContent: { paddingHorizontal: 27, paddingTop: 38, paddingBottom: 65, width: "100%", maxWidth: 680, alignSelf: "center" },
  eyebrow: { color: PURPLE, fontSize: 9, fontWeight: "900", letterSpacing: 1.6 },
  chapterTitle: { fontSize: 28, lineHeight: 35, fontWeight: "900", letterSpacing: -0.5, marginTop: 10 },
  rule: { height: 1, marginVertical: 25 },
  paragraph: { fontFamily: "Georgia", letterSpacing: 0.08, marginBottom: 21 },
  endText: { fontSize: 12, textAlign: "center", marginTop: 26, marginBottom: 28 },
  navigation: { flexDirection: "row", gap: 10, marginTop: 8 },
  navButton: { flex: 1, minWidth: 0, minHeight: 66, padding: 11, borderWidth: 1, borderRadius: 8, justifyContent: "center" },
  navSpacer: { flex: 1 },
  navLabel: { color: PURPLE, fontSize: 9, fontWeight: "900", letterSpacing: 0.7 },
  navTitle: { fontSize: 11, fontWeight: "700", marginTop: 5 },
  nextButton: { flex: 1, minWidth: 0, minHeight: 66, padding: 11, borderRadius: 8, backgroundColor: "#6D28D9", justifyContent: "center" },
  nextLabel: { color: "#E9DFFF", fontSize: 9, fontWeight: "900", letterSpacing: 0.7 },
  nextTitle: { color: "#FFFFFF", fontSize: 11, fontWeight: "800", marginTop: 5 },
  syncNote: { fontSize: 10, lineHeight: 16, textAlign: "center", marginTop: 24 },
  chapterPanel: { position: "absolute", zIndex: 20, top: 125, left: 14, right: 14, borderWidth: 1, borderRadius: 10, padding: 13, shadowColor: "#000", shadowOpacity: 0.15, shadowRadius: 14, elevation: 8 },
  panelHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingBottom: 9 },
  panelTitle: { fontSize: 16, fontWeight: "900" },
  chapterRow: { minHeight: 45, flexDirection: "row", alignItems: "center", gap: 11, borderBottomWidth: 1, paddingHorizontal: 5 },
  chapterCurrent: { backgroundColor: "#F1EBFC" },
  chapterNumber: { width: 25, fontSize: 11, fontWeight: "900" },
  chapterRowTitle: { flex: 1, fontSize: 12, fontWeight: "600" },
  readingNow: { color: PURPLE, fontSize: 8, fontWeight: "900" },
  loadingText: { textAlign: "center", marginTop: 15, fontSize: 12 },
  title: { fontSize: 24, fontWeight: "900" },
  subtle: { fontSize: 13, lineHeight: 21, marginTop: 10 },
  primary: { backgroundColor: PURPLE, paddingVertical: 14, paddingHorizontal: 18, borderRadius: 8, alignItems: "center", marginTop: 22 },
  primaryText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  secondary: { padding: 14, alignItems: "center" },
  secondaryText: { color: PURPLE, fontSize: 12, fontWeight: "700" },
  gate: { justifyContent: "center", padding: 20 },
  gateCard: { borderWidth: 1, borderRadius: 16, padding: 24 },
  gateTitle: { fontSize: 26, lineHeight: 32, fontWeight: "900", marginTop: 12 },
});
