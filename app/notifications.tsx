import {useCallback,useEffect,useMemo,useState} from "react";
import {ActivityIndicator,Alert,Pressable,RefreshControl,ScrollView,StyleSheet,Text,View} from "react-native";
import {useRouter} from "expo-router";
import {supabase} from "../lib/supabase";
import {useAuth} from "../providers/AuthProvider";
type Notification={id:string;recipient_id:string;actor_id:string|null;kind:string;message:string;link_url:string;read_at:string|null;created_at:string;newsletter_title?:string|null;newsletter_body?:string|null};
type Filter="all"|"unread";
const purple="#6D28D9";
function iconFor(kind:string){if(kind.includes("like"))return "♡";if(kind.includes("comment")||kind.includes("reply"))return "✎";if(kind.includes("follow"))return "＋";if(kind.includes("spark")||kind.includes("tip"))return "✦";if(kind.includes("newsletter"))return "✉";return "•";}
function labelFor(kind:string){return kind.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());}
function relativeTime(value:string){const ms=Date.now()-new Date(value).getTime();if(ms<60000)return "Just now";if(ms<3600000)return Math.floor(ms/60000)+"m ago";if(ms<86400000)return Math.floor(ms/3600000)+"h ago";if(ms<604800000)return Math.floor(ms/86400000)+"d ago";return new Date(value).toLocaleDateString();}
export default function Notifications(){
 const router=useRouter();const {session}=useAuth();const [items,setItems]=useState<Notification[]>([]);const [filter,setFilter]=useState<Filter>("all");const [loading,setLoading]=useState(true);const [refreshing,setRefreshing]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 const load=useCallback(async(showSpinner=true)=>{
  if(!session?.user.id){setItems([]);setLoading(false);setRefreshing(false);return;}
  if(showSpinner)setLoading(true);setError("");
  const result=await supabase.from("notifications").select("id,recipient_id,actor_id,kind,message,link_url,read_at,created_at,newsletter_title,newsletter_body").eq("recipient_id",session.user.id).order("created_at",{ascending:false}).limit(100);
  if(result.error)setError(result.error.message);else setItems((result.data||[]) as Notification[]);
  setLoading(false);setRefreshing(false);
 },[session?.user.id]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{if(!session?.user.id)return;const channel=supabase.channel("native-notifications-"+session.user.id).on("postgres_changes",{event:"*",schema:"public",table:"notifications",filter:"recipient_id=eq."+session.user.id},()=>{void load(false);}).subscribe();return()=>{void supabase.removeChannel(channel);};},[session?.user.id,load]);
 const unread=useMemo(()=>items.filter(n=>!n.read_at).length,[items]);
 const visible=useMemo(()=>filter==="unread"?items.filter(n=>!n.read_at):items,[filter,items]);
 async function markRead(item:Notification){
  if(!item.read_at){const now=new Date().toISOString();setItems(old=>old.map(n=>n.id===item.id?{...n,read_at:now}:n));const result=await supabase.from("notifications").update({read_at:now}).eq("id",item.id).eq("recipient_id",session!.user.id);if(result.error){setItems(old=>old.map(n=>n.id===item.id?{...n,read_at:null}:n));Alert.alert("Could not update notification",result.error.message);return;}}
  openLink(item.link_url);
 }
 function openLink(path:string){
  if(path.startsWith("/book/")){router.push({pathname:"/book/[id]",params:{id:path.split("/")[2]}});return;}
  if(path.startsWith("/chapter/")){router.push({pathname:"/chapter/[id]",params:{id:path.split("/")[2]}});return;}
  if(path==="/community"||path.startsWith("/community/")){router.push("/(tabs)/community");return;}
  if(path==="/dashboard/earnings"){router.push("/earnings");return;}
  router.push("/(tabs)");
 }
 async function markAll(){
  if(!session?.user.id||unread===0)return;setBusy(true);const now=new Date().toISOString();const old=items;setItems(old.map(n=>n.read_at?n:{...n,read_at:now}));
  const result=await supabase.from("notifications").update({read_at:now}).eq("recipient_id",session.user.id).is("read_at",null);
  setBusy(false);if(result.error){setItems(old);Alert.alert("Could not mark notifications read",result.error.message);}
 }
 if(!session)return <View style={s.center}><Text style={s.title}>Notifications</Text><Text style={s.muted}>Sign in to see updates about your stories and community activity.</Text><Pressable style={s.primary} onPress={()=>router.push("/sign-in")}><Text style={s.primaryText}>Sign in</Text></Pressable></View>;
 return <View style={s.screen}>
  <View style={s.header}><Pressable onPress={()=>router.back()}><Text style={s.back}>‹ Back</Text></Pressable><View style={s.titleRow}><View><Text style={s.kicker}>YOUR PALIXIA UPDATES</Text><Text style={s.title}>Notifications</Text></View>{unread>0&&<View style={s.count}><Text style={s.countText}>{unread>99?"99+":unread}</Text></View>}</View>
   <View style={s.actions}><View style={s.filters}><Pressable onPress={()=>setFilter("all")} style={[s.filter,filter==="all"&&s.filterActive]}><Text style={[s.filterText,filter==="all"&&s.filterTextActive]}>All</Text></Pressable><Pressable onPress={()=>setFilter("unread")} style={[s.filter,filter==="unread"&&s.filterActive]}><Text style={[s.filterText,filter==="unread"&&s.filterTextActive]}>Unread {unread>0?"("+unread+")":""}</Text></Pressable></View><Pressable disabled={busy||unread===0} onPress={()=>void markAll()}><Text style={[s.markAll,(busy||unread===0)&&{opacity:.4}]}>{busy?"Saving…":"Mark all read"}</Text></Pressable></View>
  </View>
  {loading?<ActivityIndicator color={purple} style={{marginTop:40}}/>:<ScrollView contentContainerStyle={s.list} refreshControl={<RefreshControl refreshing={refreshing} tintColor={purple} onRefresh={()=>{setRefreshing(true);void load(false);}}/>}>
   {visible.length===0?<View style={s.empty}><Text style={s.emptyIcon}>✦</Text><Text style={s.emptyTitle}>{filter==="unread"?"You're all caught up":"No notifications yet"}</Text><Text style={s.muted}>{filter==="unread"?"New updates will appear here when they arrive.":"When readers interact with your stories or community posts, you'll see the updates here."}</Text></View>:visible.map(item=><Pressable key={item.id} onPress={()=>void markRead(item)} style={[s.item,!item.read_at&&s.unreadItem]}>
    <View style={[s.icon,!item.read_at&&s.iconUnread]}><Text style={s.iconText}>{iconFor(item.kind)}</Text></View>
    <View style={s.itemBody}><View style={s.itemTop}><Text style={s.kind}>{labelFor(item.kind)}</Text><Text style={s.time}>{relativeTime(item.created_at)}</Text></View><Text style={s.message}>{item.message}</Text>{!!item.newsletter_title&&<Text style={s.newsletterTitle}>{item.newsletter_title}</Text>}{!!item.newsletter_body&&<Text style={s.newsletterBody} numberOfLines={3}>{item.newsletter_body}</Text>}<Text style={s.openHint}>Tap to open ›</Text></View>
    {!item.read_at&&<View style={s.dot}/>}
   </Pressable>)}
  </ScrollView>}
  {!!error&&<Text style={s.error}>Could not load all notifications: {error}</Text>}
 </View>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#F7F4FC"},center:{flex:1,justifyContent:"center",padding:24,backgroundColor:"#F7F4FC"},header:{paddingHorizontal:18,paddingTop:20,paddingBottom:12,borderBottomWidth:1,borderBottomColor:"#EEE8F8"},back:{fontSize:13,fontWeight:"800",color:purple,marginBottom:18},kicker:{fontSize:9,fontWeight:"900",letterSpacing:1.3,color:purple},titleRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},title:{fontSize:28,fontWeight:"900",letterSpacing:-.6,color:"#24113F",marginTop:5},count:{minWidth:29,height:29,borderRadius:16,backgroundColor:"#5B21B6",alignItems:"center",justifyContent:"center",paddingHorizontal:8},countText:{fontSize:11,fontWeight:"900",color:"#FFFFFF"},actions:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:18},filters:{flexDirection:"row",gap:6},filter:{paddingHorizontal:13,paddingVertical:8,borderRadius:18,backgroundColor:"#F6F2FC"},filterActive:{backgroundColor:"#5B21B6"},filterText:{fontSize:10,fontWeight:"800",color:"#746987"},filterTextActive:{color:"#FFFFFF"},markAll:{fontSize:10,fontWeight:"900",color:purple},list:{paddingHorizontal:14,paddingBottom:35},item:{flexDirection:"row",alignItems:"flex-start",gap:11,paddingVertical:15,paddingHorizontal:9,borderBottomWidth:1,borderBottomColor:"#F0EBF7"},unreadItem:{backgroundColor:"#FFFFFF"},icon:{width:37,height:37,borderRadius:20,backgroundColor:"#F0E9FA",alignItems:"center",justifyContent:"center"},iconUnread:{backgroundColor:"#E8DDFB"},iconText:{fontSize:19,fontWeight:"800",color:purple},itemBody:{flex:1},itemTop:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},kind:{fontSize:9,fontWeight:"900",color:"#6D28D9",flex:1},time:{fontSize:9,color:"#8A819B"},message:{fontSize:12,lineHeight:18,color:"#24113F",marginTop:5},newsletterTitle:{fontSize:13,fontWeight:"900",color:"#2E1065",marginTop:7},newsletterBody:{fontSize:11,lineHeight:16,color:"#746987",marginTop:4},openHint:{fontSize:9,fontWeight:"800",color:purple,marginTop:7},dot:{width:7,height:7,borderRadius:5,backgroundColor:purple,marginTop:7},empty:{alignItems:"center",paddingHorizontal:28,paddingTop:75},emptyIcon:{fontSize:35,color:"#C4B0F5"},emptyTitle:{fontSize:16,fontWeight:"900",color:"#24113F",marginTop:14},muted:{fontSize:12,lineHeight:19,color:"#746987",textAlign:"center",marginTop:7},primary:{backgroundColor:purple,padding:13,borderRadius:14,alignItems:"center",marginTop:16},primaryText:{color:"#FFFFFF",fontSize:12,fontWeight:"800"},error:{fontSize:10,color:"#B42318",padding:12}
});