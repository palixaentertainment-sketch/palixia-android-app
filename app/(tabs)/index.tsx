import {useCallback,useEffect,useState} from "react";
import {useRouter} from "expo-router";
import {ActivityIndicator,Image,Pressable,RefreshControl,ScrollView,StyleSheet,Text,View} from "react-native";
import {supabase} from "../../lib/supabase";
import {useAuth} from "../../providers/AuthProvider";

type Book={id:string;title:string;cover_url:string|null;author_name:string|null;genre_name:string|null;chapter_count:number|null;description?:string|null;story_status?:string|null;progress?:number|null};
function Shelf({title,subtitle,books,onBook}:{title:string;subtitle?:string;books:Book[];onBook:(id:string)=>void}){
  if(!books.length)return null;
  return <View style={s.shelfSection}>
    <View style={s.sectionHead}><View style={{flex:1}}><Text style={s.sectionTitle}>{title}</Text>{!!subtitle&&<Text style={s.sectionSub}>{subtitle}</Text>}</View><Text style={s.seeAll}>See all</Text></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.shelf}>
      {books.map(b=><Pressable key={b.id} onPress={()=>onBook(b.id)} style={s.book}>
        {b.cover_url?<Image source={{uri:b.cover_url}} style={s.cover}/>:<View style={[s.cover,s.coverBlank]}><Text style={s.coverMark}>P</Text><Text style={s.coverBlankTitle}>{b.title}</Text></View>}
        <Text numberOfLines={2} style={s.bookTitle}>{b.title}</Text>
        <Text numberOfLines={1} style={s.author}>{b.author_name||"Independent author"}</Text>{b.progress!=null&&<Text style={s.progressLabel}>{Math.round(b.progress)}% read</Text>}
      </Pressable>)}
    </ScrollView>
  </View>;
}
export default function Home(){
  const router=useRouter();const {session}=useAuth();
  const [featured,setFeatured]=useState<Book[]>([]);const [newest,setNewest]=useState<Book[]>([]);const [trending,setTrending]=useState<Book[]>([]);const [completed,setCompleted]=useState<Book[]>([]);const [continueReading,setContinueReading]=useState<Book[]>([]);
  const [loading,setLoading]=useState(true);const [refreshing,setRefreshing]=useState(false);
  const load=useCallback(async()=>{
    const fields="id,title,cover_url,author_name,genre_name,chapter_count,description,story_status";
    const [f,n,t,c]=await Promise.all([
      supabase.from("book_cards").select(fields).eq("book_type","text").eq("featured",true).order("created_at",{ascending:false}).limit(8),
      supabase.from("book_cards").select(fields).eq("book_type","text").order("created_at",{ascending:false}).limit(12),
      supabase.from("book_cards").select(fields).eq("book_type","text").order("reads",{ascending:false}).limit(8),
      supabase.from("book_cards").select(fields).eq("book_type","text").eq("story_status","completed").order("created_at",{ascending:false}).limit(8)
    ]);
    setFeatured(f.data||[]);setNewest(n.data||[]);setTrending(t.data||[]);setCompleted(c.data||[]);
    if(session?.user.id){
      const p=await supabase.from("reading_progress").select("book_id,progress,updated_at").eq("user_id",session.user.id).order("updated_at",{ascending:false}).limit(8);
      const ids=(p.data||[]).map(x=>x.book_id);
      if(ids.length){
        const result=await supabase.from("book_cards").select(fields).in("id",ids);
        const byId=new Map((result.data||[]).map(x=>[x.id,x]));
        setContinueReading((p.data||[]).map(x=>{const book=byId.get(x.book_id);return book?{...book,progress:x.progress}:null;}).filter(Boolean) as Book[]);
      }else setContinueReading([]);
    }else setContinueReading([]);
    setLoading(false);setRefreshing(false);
  },[session?.user.id]);
  useEffect(()=>{load();},[load]);
  function open(id:string){router.push({pathname:"/book/[id]",params:{id}});}
  return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} tintColor="#6D28D9" onRefresh={()=>{setRefreshing(true);load();}}/>}>
    <View style={s.header}><View><Text style={s.brand}>palixia</Text><Text style={s.tagline}>READ · PUBLISH · CONNECT</Text></View><Pressable onPress={()=>router.push("/profile")} style={s.profileButton}><Text style={s.profileLetter}>{session?.user.email?.[0]?.toUpperCase()||"P"}</Text></Pressable></View>
    <View style={s.hero}>
      <Text style={s.eyebrow}>A HOME FOR INDEPENDENT STORIES</Text>
      <Text style={s.heroTitle}>Every story deserves a reader.</Text>
      <Text style={s.heroBody}>Discover original stories from independent authors around the world. Find new voices, explore different worlds, and share stories of your own.</Text>
      <View style={s.heroActions}>
        <Pressable onPress={()=>router.push("/discover")} style={s.primary}><Text style={s.primaryText}>Explore stories</Text></Pressable>
        <Pressable onPress={()=>router.push(session?"/profile":"/sign-in")} style={s.secondary}><Text style={s.secondaryText}>Publish your story</Text></Pressable>
      </View>
      <Text style={s.freeNote}>Read for free. Publish for free. Earn through reader support.</Text>
      <View style={s.heroDecoration}><View style={s.heroCircle}/><Text style={s.heroSpark}>✦</Text></View>
    </View>
    {loading?<ActivityIndicator color="#6D28D9" style={{marginTop:36}}/>:<>
      <Shelf title="Pick up where you left off" subtitle="Continue reading from your saved progress." books={continueReading} onBook={open}/>\n      <Shelf title="Featured on Palixia" subtitle="Stories selected by the Palixia team." books={featured} onBook={open}/>\n      <Shelf title="Trending now" subtitle="Stories readers are spending time with." books={trending} onBook={open}/>
      <Shelf title="New stories" subtitle="Recent releases from independent writers." books={newest} onBook={open}/>
      <Shelf title="Completed stories" subtitle="Enjoy a story from beginning to end." books={completed} onBook={open}/>
      {!featured.length&&!newest.length&&!trending.length&&!completed.length&&!continueReading.length&&<View style={s.empty}><Text style={s.emptyTitle}>Your next story is waiting.</Text><Text style={s.sectionSub}>Explore Palixia to find independent stories and new voices.</Text><Pressable onPress={()=>router.push("/discover")} style={s.primary}><Text style={s.primaryText}>Discover stories</Text></Pressable></View>}
    </>}
    <View style={s.footer}><Text style={s.footerBrand}>palixia</Text><Text style={s.footerText}>A home for independent stories.</Text><Text style={s.footerFine}>Read · Publish · Connect</Text></View>
  </ScrollView>;
}
const s=StyleSheet.create({
screen:{flex:1,backgroundColor:"#FFFFFF"},content:{paddingBottom:30},header:{paddingHorizontal:18,paddingTop:16,paddingBottom:14,flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderBottomWidth:1,borderBottomColor:"#E7DEFA"},brand:{fontSize:29,fontWeight:"900",letterSpacing:-1.5,color:"#2E1065"},tagline:{fontSize:8.5,letterSpacing:1.6,color:"#655B80",marginTop:1,fontWeight:"700"},profileButton:{width:38,height:38,borderRadius:20,backgroundColor:"#F1EBFC",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#E7DEFA"},profileLetter:{fontSize:15,fontWeight:"800",color:"#6D28D9"},
hero:{margin:16,padding:21,borderRadius:10,backgroundColor:"#F5F0FF",borderWidth:1,borderColor:"#E7DEFA",overflow:"hidden"},eyebrow:{fontSize:9,fontWeight:"800",letterSpacing:1.5,color:"#6D28D9"},heroTitle:{fontSize:31,lineHeight:36,fontWeight:"900",letterSpacing:-.8,color:"#1B1033",marginTop:13,maxWidth:310},heroBody:{fontSize:14,lineHeight:21,color:"#655B80",marginTop:12,maxWidth:360},heroActions:{flexDirection:"row",gap:9,flexWrap:"wrap",marginTop:18},primary:{backgroundColor:"#6D28D9",paddingHorizontal:16,paddingVertical:12,borderRadius:6,alignItems:"center",justifyContent:"center"},primaryText:{color:"#FFFFFF",fontWeight:"700",fontSize:13},secondary:{paddingHorizontal:15,paddingVertical:11,borderRadius:6,borderWidth:1,borderColor:"#C4B0F5",justifyContent:"center"},secondaryText:{color:"#2E1065",fontSize:13,fontWeight:"700"},freeNote:{color:"#655B80",fontSize:10,marginTop:15},heroDecoration:{position:"absolute",right:-45,bottom:-70,width:170,height:170},heroCircle:{width:170,height:170,borderRadius:90,backgroundColor:"#C4B0F5",opacity:.25},heroSpark:{position:"absolute",top:22,left:28,fontSize:36,color:"#6D28D9"},
shelfSection:{marginTop:20},sectionHead:{paddingHorizontal:18,flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:12},sectionTitle:{fontSize:20,fontWeight:"800",color:"#1B1033",letterSpacing:-.3},sectionSub:{fontSize:11,color:"#655B80",marginTop:3},seeAll:{fontSize:11,fontWeight:"700",color:"#6D28D9"},shelf:{paddingHorizontal:18,gap:12,paddingBottom:4},book:{width:116},cover:{width:116,height:174,borderRadius:5,backgroundColor:"#F1EBFC"},coverBlank:{alignItems:"center",justifyContent:"center",padding:10,backgroundColor:"#2E1065"},coverMark:{fontSize:30,color:"#C4B0F5",fontWeight:"900"},coverBlankTitle:{color:"#FFFFFF",fontSize:12,fontWeight:"800",textAlign:"center",marginTop:8},bookTitle:{fontSize:12,fontWeight:"700",lineHeight:16,color:"#1B1033",marginTop:7},author:{fontSize:10,color:"#655B80",marginTop:3},progressLabel:{fontSize:9,color:"#6D28D9",fontWeight:"700",marginTop:3},empty:{margin:18,padding:20,backgroundColor:"#FAF8FF",borderRadius:8,borderWidth:1,borderColor:"#E7DEFA",gap:12},emptyTitle:{fontSize:19,fontWeight:"800",color:"#1B1033"},footer:{marginTop:36,padding:20,borderTopWidth:1,borderTopColor:"#E7DEFA",backgroundColor:"#FAF8FF"},footerBrand:{fontSize:24,fontWeight:"900",color:"#2E1065"},footerText:{fontSize:12,color:"#655B80",marginTop:5},footerFine:{fontSize:9,color:"#6D28D9",letterSpacing:1.5,marginTop:10}
});