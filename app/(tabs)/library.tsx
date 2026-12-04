import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../providers/AuthProvider";

type Book = { id: string; title: string; cover_url: string | null; author_name?: string | null };
type Saved = { id: string; shelf: string | null; created_at: string; books?: Book | Book[] | null };
type Progress = { book_id: string; chapter_id: string; progress: number; updated_at: string };
type Tab = "Want to Read" | "Reading Now" | "Finished";

const PURPLE = "#6D28D9";
const tabs: Tab[] = ["Want to Read", "Reading Now", "Finished"];

export default function Library() {
  const router = useRouter();
  const { session } = useAuth();
  const [tab, setTab] = useState<Tab>("Want to Read");
  const [saved, setSaved] = useState<Saved[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [books, setBooks] = useState<Record<string, Book>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.user.id) {
      setSaved([]);
      setProgress([]);
      setBooks({});
      setLoading(false);
      setRefreshing(false);
      return;
    }
    const [marks, reads] = await Promise.all([
      supabase.from("bookmarks").select("id,shelf,created_at,books(id,title,cover_url,author_name)").eq("user_id", session.user.id).order("created_at", { ascending: false }),
      supabase.from("reading_progress").select("book_id,chapter_id,progress,updated_at").eq("user_id", session.user.id).order("updated_at", { ascending: false })
    ]);
    const savedRows = (marks.data || []) as Saved[];
    const progressRows = (reads.data || []) as Progress[];
    const ids = Array.from(new Set([...savedRows.map(x => {
      const b = Array.isArray(x.books) ? x.books[0] : x.books;
      return b?.id;
    }), ...progressRows.map(x => x.book_id)].filter(Boolean))) as string[];
    let map: Record<string, Book> = {};
    savedRows.forEach(x => {
      const b = Array.isArray(x.books) ? x.books[0] : x.books;
      if (b?.id) map[b.id] = b;
    });
    if (ids.length) {
      const missing = ids.filter(id => !map[id]);
      if (missing.length) {
        const result = await supabase.from("book_cards").select("id,title,cover_url,author_name").in("id", missing);
        (result.data || []).forEach((b: Book) => { map[b.id] = b; });
      }
    }
    setSaved(savedRows);
    setProgress(progressRows);
    setBooks(map);
    setLoading(false);
    setRefreshing(false);
  }, [session?.user.id]);

  useEffect(() => { void load(); }, [load]);

  const savedBook = (item: Saved) => Array.isArray(item.books) ? item.books[0] : item.books;
  const rows = tab === "Want to Read"
    ? saved.filter(x => (x.shelf || "Want to Read") === "Want to Read")
    : (() => {
        const fromSaved = saved.filter(x => x.shelf === tab).map(x => {
          const bookId = savedBook(x)?.id || "";
          const read = progress.find(p => p.book_id === bookId);
          return { book_id: bookId, progress: read?.progress ?? (tab === "Finished" ? 100 : 0), chapter_id: read?.chapter_id };
        });
        const fromProgress = progress.filter(x => tab === "Reading Now" ? x.progress > 0 && x.progress < 100 : x.progress >= 100)
          .map(x => ({ book_id: x.book_id, progress: x.progress, chapter_id: x.chapter_id }));
        const merged = new Map<string, { book_id: string; progress: number; chapter_id?: string }>();
        [...fromSaved, ...fromProgress].forEach(x => { if (x.book_id) merged.set(x.book_id, x); });
        return Array.from(merged.values());
      })();

  async function changeShelf(bookId: string, shelf: Tab) {
    if (!session?.user.id) return;
    setBusy(bookId);
    const existing = saved.find(x => savedBook(x)?.id === bookId);
    let error;
    if (existing) {
      ({ error } = await supabase.from("bookmarks").update({ shelf }).eq("id", existing.id).eq("user_id", session.user.id));
    } else {
      ({ error } = await supabase.from("bookmarks").insert({ user_id: session.user.id, book_id: bookId, shelf }));
    }
    if (!error) await load();
    setBusy(null);
  }

  async function removeSaved(bookId: string) {
    if (!session?.user.id) return;
    setBusy(bookId);
    const { error } = await supabase.from("bookmarks").delete().eq("user_id", session.user.id).eq("book_id", bookId);
    if (!error) await load();
    setBusy(null);
  }

  function openBook(bookId: string) {
    router.push({ pathname: "/book/[id]", params: { id: bookId } });
  }

  function openProgress(bookId: string, chapterId: string) {
    router.push({ pathname: "/chapter/[id]", params: { id: chapterId } });
  }

  return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} tintColor={PURPLE} onRefresh={() => { setRefreshing(true); void load(); }} />}>
    <Text style={s.kicker}>YOUR READING SPACE</Text>
    <Text style={s.title}>Your library</Text>
    <Text style={s.sub}>Keep your saved stories and reading journey together.</Text>
    {!session ? <View style={s.empty}><Text style={s.emptyTitle}>Your library starts with an account.</Text><Text style={s.sub}>Sign in to save stories and keep your reading organised.</Text><Pressable onPress={() => router.push("/sign-in")} style={s.button}><Text style={s.buttonText}>Log in to Palixia</Text></Pressable></View> :
      <>
        <View style={s.stats}><View style={s.stat}><Text style={s.statValue}>{saved.length}</Text><Text style={s.statLabel}>SAVED</Text></View><View style={s.stat}><Text style={s.statValue}>{progress.filter(x => x.progress > 0 && x.progress < 100).length}</Text><Text style={s.statLabel}>IN PROGRESS</Text></View><View style={s.stat}><Text style={s.statValue}>{progress.filter(x => x.progress >= 100).length}</Text><Text style={s.statLabel}>FINISHED</Text></View></View>
        <View style={s.tabs}>{tabs.map(item => <Pressable key={item} onPress={() => setTab(item)} style={[s.tab, tab === item && s.tabActive]}><Text style={[s.tabText, tab === item && s.tabTextActive]}>{item}</Text></Pressable>)}</View>
        {loading ? <ActivityIndicator color={PURPLE} style={{ marginTop: 30 }} /> :
          rows.length === 0 ? <View style={s.empty}><Text style={s.emptyTitle}>{tab === "Want to Read" ? "Your next favourite starts here." : tab === "Reading Now" ? "Nothing in progress yet." : "Your finished stories will live here."}</Text><Text style={s.sub}>{tab === "Want to Read" ? "Save books from Discover and build a list for later." : tab === "Reading Now" ? "Open a story and your reading progress will appear here." : "Complete a story to add it to your finished shelf."}</Text><Pressable onPress={() => router.push("/discover")} style={s.button}><Text style={s.buttonText}>Explore stories</Text></Pressable></View> :
            <View style={s.list}>{rows.map((row: any) => {
              const bookId = tab === "Want to Read" ? savedBook(row)?.id : row.book_id;
              const book = bookId ? books[bookId] || savedBook(row) : undefined;
              if (!bookId || !book) return null;
              const percent = row.progress ?? progress.find(x => x.book_id === bookId)?.progress ?? 0;
              const chapterId = row.chapter_id || progress.find(x => x.book_id === bookId)?.chapter_id;
              return <View key={bookId} style={s.item}>
                <Pressable onPress={() => openBook(bookId)}>{book.cover_url ? <Image source={{ uri: book.cover_url }} style={s.cover} /> : <View style={[s.cover, s.blank]}><Text style={s.blankMark}>P</Text></View>}</Pressable>
                <View style={s.info}>
                  <Pressable onPress={() => openBook(bookId)}><Text numberOfLines={2} style={s.book}>{book.title}</Text><Text numberOfLines={1} style={s.author}>{book.author_name || "Independent author"}</Text></Pressable>
                  {tab !== "Want to Read" && <><View style={s.track}><View style={[s.fill, { width: Math.min(100, percent) + "%" }]} /></View><Text style={s.percent}>{Math.round(percent)}% complete</Text></>}
                  <View style={s.actions}>
                    {tab === "Want to Read" ? <Pressable onPress={() => openBook(bookId)}><Text style={s.action}>Open book →</Text></Pressable> : <Pressable onPress={() => chapterId ? openProgress(bookId, chapterId) : openBook(bookId)}><Text style={s.action}>{chapterId ? "Continue →" : "Open book →"}</Text></Pressable>}
                    <Pressable disabled={busy === bookId} onPress={() => tab === "Want to Read" ? removeSaved(bookId) : changeShelf(bookId, tab === "Reading Now" ? "Finished" : "Reading Now")}><Text style={s.mutedAction}>{tab === "Want to Read" ? "Remove" : tab === "Reading Now" ? "Mark finished" : "Move back"}</Text></Pressable>
                  </View>
                </View>
              </View>;
            })}</View>
        }
      </>
    }
  </ScrollView>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFFFFF" },
  content: { padding: 18, paddingTop: 25, paddingBottom: 45 },
  kicker: { fontSize: 9, fontWeight: "800", letterSpacing: 1.4, color: PURPLE },
  title: { fontSize: 28, fontWeight: "900", letterSpacing: -0.6, color: "#1B1033", marginTop: 8 },
  sub: { fontSize: 13, lineHeight: 20, color: "#655B80", marginTop: 7 },
  stats: { flexDirection: "row", marginTop: 22, borderWidth: 1, borderColor: "#E7DEFA", borderRadius: 9, paddingVertical: 13, backgroundColor: "#FAF8FF" },
  stat: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 20, fontWeight: "900", color: "#2E1065" },
  statLabel: { fontSize: 8, letterSpacing: 1, fontWeight: "800", color: "#655B80", marginTop: 3 },
  tabs: { flexDirection: "row", gap: 6, marginTop: 23, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: "#E7DEFA" },
  tab: { flex: 1, paddingVertical: 10, alignItems: "center", borderRadius: 7 },
  tabActive: { backgroundColor: "#F1EBFC" },
  tabText: { color: "#655B80", fontSize: 10, fontWeight: "700" },
  tabTextActive: { color: PURPLE },
  empty: { padding: 19, borderWidth: 1, borderColor: "#E7DEFA", backgroundColor: "#FAF8FF", borderRadius: 9, marginTop: 20 },
  emptyTitle: { fontSize: 17, fontWeight: "800", color: "#1B1033" },
  button: { backgroundColor: PURPLE, alignSelf: "flex-start", paddingVertical: 11, paddingHorizontal: 15, borderRadius: 6, marginTop: 15 },
  buttonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 12 },
  list: { marginTop: 16, gap: 12 },
  item: { flexDirection: "row", gap: 13, padding: 11, borderWidth: 1, borderColor: "#E7DEFA", borderRadius: 9, backgroundColor: "#FFFFFF" },
  cover: { width: 68, height: 100, borderRadius: 5, backgroundColor: "#F1EBFC" },
  blank: { alignItems: "center", justifyContent: "center", backgroundColor: "#2E1065" },
  blankMark: { color: "#C4B0F5", fontSize: 27, fontWeight: "900" },
  info: { flex: 1, justifyContent: "center" },
  book: { fontSize: 14, fontWeight: "800", color: "#1B1033" },
  author: { fontSize: 10, color: "#655B80", marginTop: 4 },
  track: { height: 4, backgroundColor: "#E7DEFA", borderRadius: 5, marginTop: 10, overflow: "hidden" },
  fill: { height: 4, backgroundColor: PURPLE },
  percent: { color: "#655B80", fontSize: 9, marginTop: 4 },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10, flexWrap: "wrap", gap: 8 },
  action: { color: PURPLE, fontSize: 10, fontWeight: "800" },
  mutedAction: { color: "#827795", fontSize: 9, fontWeight: "700" }
});
