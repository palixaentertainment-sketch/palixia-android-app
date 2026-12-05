import {useCallback,useEffect,useRef,useState} from "react";
import {useRouter} from "expo-router";
import {ActivityIndicator,Image,Pressable,RefreshControl,ScrollView,StyleSheet,Text,View,useWindowDimensions} from "react-native";
import {supabase} from "../../lib/supabase";
import {useAuth} from "../../providers/AuthProvider";
import {Ionicons} from "@expo/vector-icons";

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
  const router=useRouter();const {session}=useAuth();const {width}=useWindowDimensions();
  const bannerRef=useRef<ScrollView>(null);const [activeBanner,setActiveBanner]=useState(0);const bannerWidth=width-32;
  const banners=[
    {eyebrow:"PALIXIA",title:"Every story deserves a reader.",body:"Discover original stories and find your next favourite.",action:"Explore stories",background:"#2E1065",accent:"#8B5CF6",route:"/discover"},
    {eyebrow:"FOR WRITERS",title:"Your story belongs here.",body:"Publish for free and reach readers around the world.",action:"Start publishing",background:"#5B21B6",accent:"#C4B0F5",route:session?"/profile":"/sign-in"},
    {eyebrow:"SUPPORT INDIE WRITERS",title:"Help a story go further.",body:"Send Sparks to support the writers whose work you love.",action:"Discover writers",background:"#3B176D",accent:"#A78BFA",route:"/discover"}
  ];
  useEffect(()=>{const timer=setInterval(()=>{setActiveBanner(current=>{const next=(current+1)%banners.length;bannerRef.current?.scrollTo({x:next*bannerWidth,animated:true});return next;});},5000);return()=>clearInterval(timer);},[bannerWidth]);
  const [featured,setFeatured]=useState<Book[]>([]);const [newest,setNewest]=useState<Book[]>([]);const [trending,setTrending]=useState<Book[]>([]);const [ongoing,setOngoing]=useState<Book[]>([]);const [completed,setCompleted]=useState<Book[]>([]);const [continueReading,setContinueReading]=useState<Book[]>([]);
  const [loading,setLoading]=useState(true);const [refreshing,setRefreshing]=useState(false);const [unreadNotifications,setUnreadNotifications]=useState(0);
  const load=useCallback(async()=>{
    const fields="id,title,cover_url,author_name,genre_name,chapter_count,description,story_status";
    const [f,n,t,c,o]=await Promise.all([
      supabase.from("book_cards").select(fields).eq("book_type","text").eq("featured",true).order("created_at",{ascending:false}).limit(8),
      supabase.from("book_cards").select(fields).eq("book_type","text").order("created_at",{ascending:false}).limit(12),
      supabase.from("book_cards").select(fields).eq("book_type","text").order("reads",{ascending:false}).limit(8),
      supabase.from("book_cards").select(fields).eq("book_type","text").eq("story_status","completed").order("created_at",{ascending:false}).limit(8),
      supabase.from("book_cards").select(fields).eq("book_type","text").eq("story_status","ongoing").order("created_at",{ascending:false}).limit(8)
    ]);
    setFeatured(f.data||[]);setNewest(n.data||[]);setTrending(t.data||[]);setCompleted(c.data||[]);setOngoing(o.data||[]);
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
  const refreshUnread=useCallback(async()=>{
    if(!session?.user.id){setUnreadNotifications(0);return;}
    const result=await supabase.from("notifications").select("id",{count:"exact",head:true}).eq("recipient_id",session.user.id).is("read_at",null);
    if(!result.error)setUnreadNotifications(result.count||0);
  },[session?.user.id]);
  useEffect(()=>{
    void refreshUnread();
    if(!session?.user.id)return;
    const channel=supabase.channel("home-notification-count-"+session.user.id)
      .on("postgres_changes",{event:"*",schema:"public",table:"notifications",filter:"recipient_id=eq."+session.user.id},()=>{void refreshUnread();})
      .subscribe();
    return()=>{void supabase.removeChannel(channel);};
  },[session?.user.id,refreshUnread]);
  function open(id:string){router.push({pathname:"/book/[id]",params:{id}});}
  return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} tintColor="#6D28D9" onRefresh={()=>{setRefreshing(true);load();}}/>}>
    <View style={s.header}><View><Text style={s.brand}>palixia</Text><Text style={s.tagline}>READ · PUBLISH · CONNECT</Text></View><View style={s.headerActions}><Pressable accessibilityRole="button" accessibilityLabel={unreadNotifications?`Notifications, ${unreadNotifications} unread`:"Notifications"} onPress={()=>router.push("/notifications")} style={s.notificationButton}><Ionicons name="notifications-outline" size={21} color="#35106F"/>{unreadNotifications>0&&<View style={s.notificationBadge}><Text style={s.notificationBadgeText}>{unreadNotifications>99?"99+":unreadNotifications}</Text></View>}</Pressable><Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={()=>router.push("/profile")} style={s.profileButton}><Text style={s.profileLetter}>{session?.user.email?.[0]?.toUpperCase()||"P"}</Text></Pressable></View></View>
    <View style={s.bannerWrap}>
      <ScrollView ref={bannerRef} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={event=>setActiveBanner(Math.round(event.nativeEvent.contentOffset.x/bannerWidth))} contentContainerStyle={s.bannerTrack}>
        {banners.map((banner,index)=><Pressable key={banner.title} onPress={()=>router.push(banner.route as any)} style={[s.promoBanner,{width:bannerWidth,backgroundColor:banner.background}]}>
          <View style={[s.bannerGlow,s.bannerGlowOne,{backgroundColor:banner.accent}]}/><View style={[s.bannerGlow,s.bannerGlowTwo,{borderColor:banner.accent}]}/>
          <Text style={s.bannerEyebrow}>{banner.eyebrow}</Text><Text style={s.bannerTitle}>{banner.title}</Text><Text style={s.bannerBody}>{banner.body}</Text>
          <View style={s.bannerBottom}><View style={s.bannerAction}><Text style={s.bannerActionText}>{banner.action}  ›</Text></View><Text style={s.bannerNumber}>0{index+1} / 0{banners.length}</Text></View>
          <Text style={[s.bannerWatermark,{color:banner.accent}]}>✦</Text>
        </Pressable>)}
      </ScrollView>
      <View style={s.bannerDots}>{banners.map((banner,index)=><View key={banner.title} style={[s.bannerDot,index===activeBanner&&s.bannerDotActive]}/>)}</View>
    </View>
    {loading?<ActivityIndicator color="#6D28D9" style={{marginTop:36}}/>:<>
      <Shelf title="Pick up where you left off" subtitle="Continue reading from your saved progress." books={continueReading} onBook={open}/>
      <Shelf title="Featured on Palixia" subtitle="Stories selected by the Palixia team." books={featured} onBook={open}/>
      <Shelf title="Trending now" subtitle="Stories readers are spending time with." books={trending} onBook={open}/>
      <Shelf title="Ongoing stories" subtitle="Follow stories that are still unfolding." books={ongoing} onBook={open}/>
      <Shelf title="New stories" subtitle="Recent releases from independent writers." books={newest} onBook={open}/>
      <Shelf title="Completed stories" subtitle="Enjoy a story from beginning to end." books={completed} onBook={open}/>
      {!featured.length&&!newest.length&&!trending.length&&!ongoing.length&&!completed.length&&!continueReading.length&&<View style={s.empty}><Text style={s.emptyTitle}>Your next story is waiting.</Text><Text style={s.sectionSub}>Explore Palixia to find independent stories and new voices.</Text><Pressable onPress={()=>router.push("/discover")} style={s.primary}><Text style={s.primaryText}>Discover stories</Text></Pressable></View>}
    </>}
    <View style={s.footer}><Text style={s.footerBrand}>palixia</Text><Text style={s.footerText}>A home for independent stories.</Text><Text style={s.footerFine}>Read · Publish · Connect</Text></View>
  </ScrollView>;
}
const s=StyleSheet.create({
screen:{flex:1,backgroundColor:"#F7F4FC"},content:{paddingBottom:108},header:{paddingHorizontal:20,paddingTop:19,paddingBottom:17,flexDirection:"row",alignItems:"center",justifyContent:"space-between",backgroundColor:"#FFFFFF",borderBottomWidth:1,borderBottomColor:"#EAE3F5"},brand:{fontSize:32,fontWeight:"900",letterSpacing:-1.8,color:"#35106F"},tagline:{fontSize:8.5,letterSpacing:1.6,color:"#655B80",marginTop:1,fontWeight:"700"},headerActions:{flexDirection:"row",alignItems:"center",gap:10},notificationButton:{width:38,height:38,borderRadius:20,backgroundColor:"#FFFFFF",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#E7DEFA"},notificationBadge:{position:"absolute",right:-3,top:-4,minWidth:17,height:17,borderRadius:9,paddingHorizontal:4,backgroundColor:"#6D28D9",alignItems:"center",justifyContent:"center",borderWidth:1.5,borderColor:"#FFFFFF"},notificationBadgeText:{fontSize:8,fontWeight:"900",color:"#FFFFFF"},profileButton:{width:38,height:38,borderRadius:20,backgroundColor:"#F1EBFC",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#E7DEFA"},profileLetter:{fontSize:15,fontWeight:"800",color:"#6D28D9"},
bannerWrap:{marginTop:18},bannerTrack:{paddingHorizontal:17},promoBanner:{height:238,borderRadius:29,padding:24,overflow:"hidden",justifyContent:"flex-start",borderWidth:1,borderColor:"rgba(255,255,255,.24)",elevation:8,shadowColor:"#24113F",shadowOpacity:.18,shadowRadius:16,shadowOffset:{width:0,height:8}},bannerEyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1.8,color:"#E9D5FF"},bannerTitle:{fontSize:32,lineHeight:37,fontWeight:"900",letterSpacing:-1.1,color:"#FFFFFF",marginTop:17,maxWidth:"83%"},bannerBody:{fontSize:13,lineHeight:21,color:"#F0E7FF",marginTop:11,maxWidth:"76%"},bannerBottom:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:"auto"},bannerAction:{paddingHorizontal:18,paddingVertical:12,borderRadius:24,backgroundColor:"#FFFFFF",elevation:2},bannerActionText:{fontSize:11,fontWeight:"800",color:"#2E1065"},bannerNumber:{fontSize:9,color:"#E9D5FF",fontWeight:"700"},bannerGlow:{position:"absolute",borderRadius:100,opacity:.22},bannerGlowOne:{width:190,height:190,right:-30,top:-65},bannerGlowTwo:{width:150,height:150,right:55,bottom:-105,borderWidth:2,backgroundColor:"transparent"},bannerWatermark:{position:"absolute",right:22,top:25,fontSize:66,opacity:.35},bannerDots:{flexDirection:"row",justifyContent:"center",alignItems:"center",gap:6,marginTop:9},bannerDot:{width:6,height:6,borderRadius:4,backgroundColor:"#D8C9F2"},bannerDotActive:{width:19,backgroundColor:"#6D28D9"},primary:{backgroundColor:"#6D28D9",paddingHorizontal:16,paddingVertical:12,borderRadius:6,alignItems:"center",justifyContent:"center"},primaryText:{color:"#FFFFFF",fontWeight:"700",fontSize:13},secondary:{paddingHorizontal:15,paddingVertical:11,borderRadius:6,borderWidth:1,borderColor:"#C4B0F5",justifyContent:"center"},secondaryText:{color:"#2E1065",fontSize:13,fontWeight:"700"},freeNote:{color:"#655B80",fontSize:10,marginTop:15},heroDecoration:{position:"absolute",right:-45,bottom:-70,width:170,height:170},heroCircle:{width:170,height:170,borderRadius:90,backgroundColor:"#C4B0F5",opacity:.25},heroSpark:{position:"absolute",top:22,left:28,fontSize:36,color:"#6D28D9"},
shelfSection:{marginTop:32},sectionHead:{paddingHorizontal:18,flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:12},sectionTitle:{fontSize:22,fontWeight:"900",color:"#24113F",letterSpacing:-.7},sectionSub:{fontSize:11,color:"#655B80",marginTop:3},seeAll:{fontSize:11,fontWeight:"700",color:"#6D28D9"},shelf:{paddingHorizontal:18,gap:12,paddingBottom:4},book:{width:140},cover:{width:140,height:210,borderRadius:13,backgroundColor:"#E9E1F6",borderWidth:1,borderColor:"#E4D9F0"},coverBlank:{alignItems:"center",justifyContent:"center",padding:10,backgroundColor:"#2E1065"},coverMark:{fontSize:30,color:"#C4B0F5",fontWeight:"900"},coverBlankTitle:{color:"#FFFFFF",fontSize:12,fontWeight:"800",textAlign:"center",marginTop:8},bookTitle:{fontSize:13,fontWeight:"800",lineHeight:18,color:"#24113F",marginTop:9},author:{fontSize:11,color:"#746987",marginTop:4},progressLabel:{fontSize:9,color:"#6D28D9",fontWeight:"700",marginTop:3},empty:{margin:18,padding:20,backgroundColor:"#FAF8FF",borderRadius:8,borderWidth:1,borderColor:"#E7DEFA",gap:12},emptyTitle:{fontSize:19,fontWeight:"800",color:"#1B1033"},footer:{marginTop:40,padding:24,borderTopWidth:1,borderTopColor:"#E7DEFA",backgroundColor:"#F0E9FA"},footerBrand:{fontSize:24,fontWeight:"900",color:"#2E1065"},footerText:{fontSize:12,color:"#655B80",marginTop:5},footerFine:{fontSize:9,color:"#6D28D9",letterSpacing:1.5,marginTop:10}
});