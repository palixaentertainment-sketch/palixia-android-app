import {useCallback,useEffect,useState} from "react";
import {ActivityIndicator,Alert,Image,Pressable,RefreshControl,ScrollView,StyleSheet,Text,View} from "react-native";
import {useRouter} from "expo-router";
import {supabase} from "../../lib/supabase";
import {useAuth} from "../../providers/AuthProvider";

type Book={id:string;title:string;cover_url:string|null};
type Saved={id:string;shelf:string|null;created_at:string;books:Book[]|Book|null};
type Progress={book_id:string;chapter_id:string;progress:number;updated_at:string};
type ProgressBook=Book&{book_id:string;progress:number;updated_at:string;chapter_id:string};

const SHELVES=["Want to Read","Reading Now","Finished"];
const PURPLE="#6D28D9";

function bookFrom(value:Saved["books"]):Book|null{return Array.isArray(value)?value[0]||null:value||null;}

export default function Library(){
 const router=useRouter();const {session}=useAuth();
 const [tab,setTab]=useState<"saved"|"progress">("saved");
 const [items,setItems]=useState<Saved[]>([]);
 const [reading,setReading]=useState<ProgressBook[]>([]);
 const [loading,setLoading]=useState(true);
 const [refreshing,setRefreshing]=useState(false);
 const [busyId,setBusyId]=useState<string|null>(null);

 const load=useCallback(async()=>{
  if(!session?.user.id){setItems([]);setReading([]);setLoading(false);setRefreshing(false);return;}
  const [savedResult,progressResult]=await Promise.all([
   supabase.from("bookmarks").select("id,shelf,created_at,books(id,title,cover_url)").eq("user_id",session.user.id).order("created_at",{ascending:false}),
   supabase.from("reading_progress").select("book_id,chapter_id,progress,updated_at").eq("user_id",session.user.id).order("updated_at",{ascending:false}).limit(50)
  ]);
  if(savedResult.error)Alert.alert("Library unavailable",savedResult.error.message);
  setItems((savedResult.data||[]) as Saved[]);
  const rows=(progressResult.data||[]) as Progress[];
  if(progressResult.error)Alert.alert("Reading history unavailable",progressResult.error.message);
  if(rows.length){
   const ids=rows.map(row=>row.book_id);
   const books=await supabase.from("book_cards").select("id,title,cover_url").in("id",ids);
   const byId=new Map((books.data||[]).map(book=>[book.id,book as Book]));
   setReading(rows.map(row=>{const book=byId.get(row.book_id);return book?{...book,progress:row.progress||0,updated_at:row.updated_at,chapter_id:row.chapter_id}:null;}).filter(Boolean) as ProgressBook[]);
  }else setReading([]);
  setLoading(false);setRefreshing(false);
 },[session?.user.id]);

 useEffect(()=>{void load();},[load]);

 async function changeShelf(item:Saved,shelf:string){
  setBusyId(item.id);
  const {error}=await supabase.from("bookmarks").update({shelf}).eq("id",item.id).eq("user_id",session?.user.id);
  setBusyId(null);
  if(error)Alert.alert("Could not update shelf",error.message);else setItems(old=>old.map(row=>row.id===item.id?{...row,shelf}:row));
 }
 async function removeSaved(item:Saved){
  Alert.alert("Remove from library?","This book will be removed from your saved list.",[
   {text:"Cancel",style:"cancel"},
   {text:"Remove",style:"destructive",onPress:async()=>{
    const {error}=await supabase.from("bookmarks").delete().eq("id",item.id).eq("user_id",session?.user.id);
    if(error)Alert.alert("Could not remove book",error.message);else setItems(old=>old.filter(row=>row.id!==item.id));
   }}
  ]);
 }
 function openBook(id:string){router.push({pathname:"/book/[id]",params:{id}});}

 const savedContent=items.length?<View style={s.list}>{items.map(item=>{
  const book=bookFrom(item.books);const shelf=item.shelf||"Want to Read";
  return <View key={item.id} style={s.item}>
   <Pressable onPress={()=>book?.id&&openBook(book.id)} style={s.bookRow}>
    {book?.cover_url?<Image source={{uri:book.cover_url}} style={s.cover}/>:<View style={[s.cover,s.blank]}><Text style={s.blankMark}>P</Text></View>}
    <View style={s.bookInfo}><Text numberOfLines={2} style={s.book}>{book?.title||"Saved book"}</Text><Text style={s.shelfLabel}>{shelf.toUpperCase()}</Text><Text style={s.open}>Open book →</Text></View>
   </Pressable>
   <View style={s.shelfControls}>{SHELVES.map(value=><Pressable key={value} disabled={busyId===item.id} onPress={()=>changeShelf(item,value)} style={[s.shelfChip,shelf===value&&s.shelfChipActive]}><Text style={[s.shelfChipText,shelf===value&&s.shelfChipTextActive]}>{value}</Text></Pressable>)}<Pressable onPress={()=>removeSaved(item)} style={s.remove}><Text style={s.removeText}>Remove</Text></Pressable></View>
  </View>;
 })}</View>:<View style={s.empty}><Text style={s.emptyTitle}>Your library is waiting.</Text><Text style={s.sub}>Save a story from Discover, then organise it into your reading shelves.</Text><Pressable onPress={()=>router.push("/discover")} style={s.button}><Text style={s.buttonText}>Explore stories</Text></Pressable></View>;

 const progressContent=reading.length?<View style={s.list}>{reading.map(item=><Pressable key={item.book_id} onPress={()=>router.push({pathname:"/chapter/[id]",params:{id:item.chapter_id}})} style={s.progressItem}>
  {item.cover_url?<Image source={{uri:item.cover_url}} style={s.cover}/>:<View style={[s.cover,s.blank]}><Text style={s.blankMark}>P</Text></View>}
  <View style={s.bookInfo}><Text numberOfLines={2} style={s.book}>{item.title}</Text><Text style={s.progressMeta}>{Math.round(item.progress)}% of book read</Text><View style={s.track}><View style={[s.fill,{width:`${Math.max(0,Math.min(100,item.progress))}%`} ]}/></View><Text style={s.open}>Continue reading →</Text></View>
 </Pressable>)}</View>:<View style={s.empty}><Text style={s.emptyTitle}>Your reading journey starts here.</Text><Text style={s.sub}>As you read while signed in, your progress will appear here so you can pick up where you stopped.</Text><Pressable onPress={()=>router.push("/discover")} style={s.button}><Text style={s.buttonText}>Find a story</Text></Pressable></View>;

 return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} tintColor={PURPLE} onRefresh={()=>{setRefreshing(true);void load();}}/>}>
  <Text style={s.kicker}>YOUR READING SPACE</Text><Text style={s.title}>Your library</Text><Text style={s.sub}>Keep your saved stories organised and return to the page you left.</Text>
  {!session?<View style={s.empty}><Text style={s.emptyTitle}>Your library starts with an account.</Text><Text style={s.sub}>Sign in to save stories and keep your reading progress organised.</Text><Pressable onPress={()=>router.push("/sign-in")} style={s.button}><Text style={s.buttonText}>Log in to Palixia</Text></Pressable></View>:<>
   <View style={s.tabs}><Pressable onPress={()=>setTab("saved")} style={[s.tab,tab==="saved"&&s.tabActive]}><Text style={[s.tabText,tab==="saved"&&s.tabTextActive]}>Saved books · {items.length}</Text></Pressable><Pressable onPress={()=>setTab("progress")} style={[s.tab,tab==="progress"&&s.tabActive]}><Text style={[s.tabText,tab==="progress"&&s.tabTextActive]}>Reading · {reading.length}</Text></Pressable></View>
   {loading?<ActivityIndicator color={PURPLE} style={{marginTop:30}}/>:tab==="saved"?savedContent:progressContent}
  </>}
 </ScrollView>;
}

const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#F7F4FC"},content:{padding:18,paddingTop:25,paddingBottom:108},kicker:{fontSize:9,fontWeight:"800",letterSpacing:1.4,color:PURPLE},title:{fontSize:32,fontWeight:"900",letterSpacing:-.9,color:"#24113F",marginTop:9},sub:{fontSize:13,lineHeight:20,color:"#746987",marginTop:7},
 tabs:{flexDirection:"row",gap:8,marginTop:22,marginBottom:4},tab:{flex:1,paddingVertical:12,borderWidth:1,borderColor:"#E9E1F1",borderRadius:14,alignItems:"center",backgroundColor:"#FFFFFF"},tabActive:{backgroundColor:"#F0E9FA",borderColor:PURPLE},tabText:{fontSize:11,fontWeight:"700",color:"#746987"},tabTextActive:{color:PURPLE},
 empty:{padding:18,borderWidth:1,borderColor:"#E9E1F1",backgroundColor:"#FFFFFF",borderRadius:16,marginTop:24},emptyTitle:{fontSize:17,fontWeight:"800",color:"#24113F"},button:{backgroundColor:PURPLE,alignSelf:"flex-start",paddingVertical:11,paddingHorizontal:15,borderRadius:13,marginTop:15},buttonText:{color:"#FFFFFF",fontWeight:"700",fontSize:12},
 list:{marginTop:18,gap:12},item:{padding:14,borderWidth:1,borderColor:"#E9E1F1",borderRadius:20,backgroundColor:"#FFFFFF",elevation:2,shadowColor:"#35106F",shadowOpacity:.04,shadowRadius:7,shadowOffset:{width:0,height:3}},bookRow:{flexDirection:"row",gap:13},cover:{width:65,height:95,borderRadius:4,backgroundColor:"#F0E9FA"},blank:{backgroundColor:"#35106F",alignItems:"center",justifyContent:"center"},blankMark:{fontSize:26,fontWeight:"900",color:"#C4B0F5"},bookInfo:{flex:1,justifyContent:"center"},book:{fontSize:14,fontWeight:"800",color:"#24113F"},shelfLabel:{fontSize:9,fontWeight:"800",letterSpacing:1,color:PURPLE,marginTop:7},open:{fontSize:11,fontWeight:"700",color:PURPLE,marginTop:9},
 shelfControls:{flexDirection:"row",flexWrap:"wrap",alignItems:"center",gap:6,marginTop:12,paddingTop:10,borderTopWidth:1,borderTopColor:"#F1EBFC"},shelfChip:{paddingHorizontal:9,paddingVertical:7,borderRadius:16,borderWidth:1,borderColor:"#E9E1F1"},shelfChipActive:{backgroundColor:"#F0E9FA",borderColor:PURPLE},shelfChipText:{fontSize:9,fontWeight:"600",color:"#746987"},shelfChipTextActive:{color:PURPLE,fontWeight:"800"},remove:{marginLeft:"auto",padding:6},removeText:{fontSize:10,color:"#B91C45",fontWeight:"700"},
 progressItem:{flexDirection:"row",gap:13,padding:14,borderWidth:1,borderColor:"#E9E1F1",borderRadius:20,backgroundColor:"#FFFFFF",elevation:2},progressMeta:{fontSize:10,color:"#746987",marginTop:7},track:{height:5,backgroundColor:"#E7DEFA",borderRadius:4,overflow:"hidden",marginTop:9},fill:{height:5,backgroundColor:PURPLE}
});