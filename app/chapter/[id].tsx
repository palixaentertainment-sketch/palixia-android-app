import {useEffect,useRef,useState} from "react";
import {ActivityIndicator,NativeScrollEvent,NativeSyntheticEvent,Pressable,ScrollView,StyleSheet,Text,View} from "react-native";
import {useLocalSearchParams,useRouter} from "expo-router";
import {supabase} from "../../lib/supabase";

export default function ChapterReader(){
 const {id}=useLocalSearchParams<{id:string}>();const router=useRouter();
 const [chapter,setChapter]=useState<any>(null);const [loading,setLoading]=useState(true);
 const [progress,setProgress]=useState(0);const [userId,setUserId]=useState<string|null>(null);
 const lastSaved=useRef(-1);
 useEffect(()=>{if(!id)return;(async()=>{
  const [{data:user},{data:ch}] = await Promise.all([supabase.auth.getUser(),supabase.from("chapters").select("id,chapter_number,title,content,book_id,is_free,status").eq("id",id).eq("status","published").eq("is_free",true).maybeSingle()]);
  if(ch){setChapter(ch);if(user.user){setUserId(user.user.id);const {data:p}=await supabase.from("reading_progress").select("progress").eq("user_id",user.user.id).eq("book_id",ch.book_id).maybeSingle();if(p?.progress!=null){setProgress(p.progress);lastSaved.current=p.progress;}}}
  setLoading(false);
 })();},[id]);
 async function saveProgress(event:NativeSyntheticEvent<NativeScrollEvent>){
  if(!chapter||!userId)return;
  const {contentOffset,contentSize,layoutMeasurement}=event.nativeEvent;
  const max=Math.max(1,contentSize.height-layoutMeasurement.height);
  const value=Math.min(100,Math.max(0,Math.round(contentOffset.y/max*100)));
  setProgress(value);
  if(Math.abs(value-lastSaved.current)<5 && value!==100)return;
  const {error}=await supabase.from("reading_progress").upsert({user_id:userId,book_id:chapter.book_id,chapter_id:chapter.id,progress:value,updated_at:new Date().toISOString()},{onConflict:"user_id,book_id"});
  if(!error)lastSaved.current=value;
 }
 return <ScrollView style={s.screen} contentContainerStyle={s.content} onScrollEndDrag={saveProgress} onMomentumScrollEnd={saveProgress} scrollEventThrottle={400}>
  <Pressable onPress={()=>router.back()}><Text style={s.back}>‹ Back to book</Text></Pressable>
  {loading?<ActivityIndicator color="#C9A7FF"/>:!chapter?<Text style={s.empty}>This chapter is unavailable.</Text>:<>
   <Text style={s.kicker}>CHAPTER {chapter.chapter_number}</Text><Text style={s.title}>{chapter.title}</Text>
   {userId?<View style={s.progressWrap}><View style={s.track}><View style={[s.fill,{width:`${progress}%`} ]}/></View><Text style={s.progressText}>{progress}% read · progress saves as you read</Text></View>:null}
   <View style={s.rule}/><Text selectable style={s.body}>{chapter.content}</Text><Text style={s.end}>— End of chapter —</Text>
  </>}
 </ScrollView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#10091B"},content:{padding:24,paddingTop:34,paddingBottom:70},back:{color:"#C9A7FF",fontSize:14,marginBottom:32},kicker:{color:"#B99AE2",fontSize:10,fontWeight:"800",letterSpacing:1.5},title:{color:"#FFF",fontSize:27,fontWeight:"800",lineHeight:35,marginTop:10},progressWrap:{marginTop:20},track:{height:5,backgroundColor:"#3A294B",borderRadius:8,overflow:"hidden"},fill:{height:5,backgroundColor:"#C9A7FF"},progressText:{color:"#A99DB5",fontSize:10,marginTop:7},rule:{height:1,backgroundColor:"#3A294B",marginVertical:24},body:{color:"#E8E0EF",fontSize:17,lineHeight:30},end:{color:"#9D8DAE",fontSize:12,textAlign:"center",marginTop:36},empty:{color:"#B8AFC4",marginTop:20}});
