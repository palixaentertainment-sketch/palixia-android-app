import {useCallback,useEffect,useState} from "react";
import {ActivityIndicator,Alert,Pressable,RefreshControl,ScrollView,StyleSheet,Switch,Text,TextInput,View} from "react-native";
import {useRouter} from "expo-router";
import {supabase} from "../lib/supabase";
import {useAuth} from "../providers/AuthProvider";

const P="#6D28D9";
type Banner={id:string;image_url:string;alt_text:string|null;link_url:string|null;is_active:boolean;sort_order:number};
type Announcement={id:string;title:string;body:string;button_label:string|null;image_url:string|null;link_label:string|null;link_url:string|null;is_active:boolean;created_at:string};
const blankA={title:"",body:"",button_label:"",image_url:"",link_label:"",link_url:""};
export default function AdminPromotions(){
 const {session}=useAuth();const router=useRouter();
 const [allowed,setAllowed]=useState(false);const [checking,setChecking]=useState(true);const [refreshing,setRefreshing]=useState(false);
 const [banners,setBanners]=useState<Banner[]>([]);const [announcements,setAnnouncements]=useState<Announcement[]>([]);
 const [bannerUrl,setBannerUrl]=useState("");const [bannerAlt,setBannerAlt]=useState("");const [bannerLink,setBannerLink]=useState("");
 const [announcement,setAnnouncement]=useState(blankA);const [editing,setEditing]=useState<string|null>(null);const [saving,setSaving]=useState(false);const [error,setError]=useState("");
 const load=useCallback(async()=>{
  if(!session){setAllowed(false);setChecking(false);return;}
  const p=await supabase.from("profiles").select("role,status").eq("id",session.user.id).maybeSingle();
  if(p.error||p.data?.role!=="admin"||p.data?.status!=="active"){setAllowed(false);setChecking(false);return;}
  setAllowed(true);
  const [b,a]=await Promise.all([
   supabase.from("homepage_banners").select("id,image_url,alt_text,link_url,is_active,sort_order").order("sort_order",{ascending:true}),
   supabase.from("community_announcements").select("id,title,body,button_label,image_url,link_label,link_url,is_active,created_at").order("created_at",{ascending:false})
  ]);
  if(b.error||a.error)setError(b.error?.message||a.error?.message||"Could not load promotions.");
  else {setBanners((b.data||[]) as Banner[]);setAnnouncements((a.data||[]) as Announcement[]);setError("");}
  setChecking(false);
 },[session?.user.id]);
 useEffect(()=>{load();},[load]);
 async function refresh(){setRefreshing(true);await load();setRefreshing(false);}
 async function addBanner(){
  if(!bannerUrl.trim()){Alert.alert("Image required","Add the full image URL first.");return;}
  setSaving(true);
  const {error:e}=await supabase.from("homepage_banners").insert({image_url:bannerUrl.trim(),alt_text:bannerAlt.trim()||null,link_url:bannerLink.trim()||null,is_active:false,sort_order:banners.length});
  setSaving(false);if(e)Alert.alert("Could not add banner",e.message);else{setBannerUrl("");setBannerAlt("");setBannerLink("");await load();}
 }
 async function toggleBanner(item:Banner,value:boolean){
  const {error:e}=await supabase.from("homepage_banners").update({is_active:value}).eq("id",item.id);
  if(e)Alert.alert("Update failed",e.message);else await load();
 }
 async function deleteBanner(item:Banner){
  Alert.alert("Delete banner?","This removes the promotional image from the banner list.",[{text:"Cancel",style:"cancel"},{text:"Delete",style:"destructive",onPress:async()=>{const {error:e}=await supabase.from("homepage_banners").delete().eq("id",item.id);if(e)Alert.alert("Delete failed",e.message);else await load();}}]);
 }
 async function saveAnnouncement(){
  if(!announcement.title.trim()||!announcement.body.trim()){Alert.alert("Missing details","An announcement needs a title and message.");return;}
  setSaving(true);
  const payload={title:announcement.title.trim(),body:announcement.body.trim(),button_label:announcement.button_label.trim()||null,image_url:announcement.image_url.trim()||null,link_label:announcement.link_label.trim()||null,link_url:announcement.link_url.trim()||null};
  const result=editing?await supabase.from("community_announcements").update(payload).eq("id",editing):await supabase.from("community_announcements").insert({...payload,is_active:false});
  setSaving(false);if(result.error){Alert.alert("Could not save announcement",result.error.message);return;}
  setAnnouncement(blankA);setEditing(null);await load();
 }
 function editAnnouncement(a:Announcement){setEditing(a.id);setAnnouncement({title:a.title,body:a.body,button_label:a.button_label||"",image_url:a.image_url||"",link_label:a.link_label||"",link_url:a.link_url||""});}
 async function toggleAnnouncement(a:Announcement,value:boolean){
  const {error:e}=await supabase.from("community_announcements").update({is_active:value}).eq("id",a.id);
  if(e)Alert.alert("Update failed",e.message);else await load();
 }
 async function deleteAnnouncement(a:Announcement){
  Alert.alert("Delete announcement?","This permanently removes the announcement.",[{text:"Cancel",style:"cancel"},{text:"Delete",style:"destructive",onPress:async()=>{const {error:e}=await supabase.from("community_announcements").delete().eq("id",a.id);if(e)Alert.alert("Delete failed",e.message);else await load();}}]);
 }
 if(checking)return <View style={s.center}><ActivityIndicator color={P}/><Text style={s.muted}>Verifying administrator access…</Text></View>;
 if(!allowed)return <View style={s.center}><Text style={s.title}>Administrator access only</Text><Text style={s.muted}>This area is restricted to active Palixia administrators.</Text><Pressable style={s.primary} onPress={()=>router.back()}><Text style={s.primaryText}>Go back</Text></Pressable></View>;
 return <ScrollView style={s.page} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={P}/>}>
  <View style={s.hero}><Text style={s.kicker}>PALIXIA CONTROL ROOM</Text><Text style={s.title}>Promotions & notices</Text><Text style={s.heroText}>Manage the visuals and announcements readers see across Palixia.</Text></View>
  {error?<Text style={s.error}>{error}</Text>:null}
  <View style={s.sectionHead}><Text style={s.section}>Homepage banners</Text><Text style={s.count}>{banners.length} total</Text></View>
  <Text style={s.help}>Add promotional images to the homepage carousel. New banners start inactive so you can review them before publishing.</Text>
  <View style={s.form}>
   <Text style={s.label}>IMAGE URL</Text><TextInput value={bannerUrl} onChangeText={setBannerUrl} placeholder="https://…" placeholderTextColor="#A49AAF" autoCapitalize="none" style={s.input}/>
   <Text style={s.label}>ALT TEXT</Text><TextInput value={bannerAlt} onChangeText={setBannerAlt} placeholder="Describe the banner" placeholderTextColor="#A49AAF" style={s.input}/>
   <Text style={s.label}>DESTINATION LINK (OPTIONAL)</Text><TextInput value={bannerLink} onChangeText={setBannerLink} placeholder="https://…" placeholderTextColor="#A49AAF" autoCapitalize="none" style={s.input}/>
   <Pressable style={[s.primary,saving&&s.disabled]} disabled={saving} onPress={addBanner}><Text style={s.primaryText}>{saving?"Saving…":"Add banner"}</Text></Pressable>
  </View>
  {banners.map(b=><View key={b.id} style={s.item}><View style={{flex:1}}><Text style={s.itemTitle} numberOfLines={2}>{b.alt_text||"Promotional banner"}</Text><Text style={s.itemSub} numberOfLines={1}>{b.image_url}</Text><Text style={s.itemSub}>Position {b.sort_order+1}</Text></View><View style={s.controls}><Text style={s.status}>{b.is_active?"LIVE":"OFF"}</Text><Switch value={b.is_active} onValueChange={v=>toggleBanner(b,v)} trackColor={{true:"#A78BFA",false:"#D9D3E2"}} thumbColor={b.is_active?P:"#fff"}/><Pressable onPress={()=>deleteBanner(b)}><Text style={s.delete}>Delete</Text></Pressable></View></View>)}
  <View style={s.sectionHead}><Text style={s.section}>Community announcements</Text><Text style={s.count}>{announcements.length} total</Text></View>
  <Text style={s.help}>Create notices for the community. Save them inactive, then switch them live when ready.</Text>
  <View style={s.form}>
   <Text style={s.formTitle}>{editing?"Edit announcement":"New announcement"}</Text>
   <Text style={s.label}>TITLE</Text><TextInput value={announcement.title} onChangeText={v=>setAnnouncement(p=>({...p,title:v}))} placeholder="Announcement title" placeholderTextColor="#A49AAF" style={s.input}/>
   <Text style={s.label}>MESSAGE</Text><TextInput value={announcement.body} onChangeText={v=>setAnnouncement(p=>({...p,body:v}))} placeholder="Write the announcement…" placeholderTextColor="#A49AAF" multiline textAlignVertical="top" style={[s.input,s.multiline]}/>
   <Text style={s.label}>BUTTON LABEL (OPTIONAL)</Text><TextInput value={announcement.button_label} onChangeText={v=>setAnnouncement(p=>({...p,button_label:v}))} placeholder="Read more" placeholderTextColor="#A49AAF" style={s.input}/>
   <Text style={s.label}>IMAGE URL (OPTIONAL)</Text><TextInput value={announcement.image_url} onChangeText={v=>setAnnouncement(p=>({...p,image_url:v}))} placeholder="https://…" placeholderTextColor="#A49AAF" autoCapitalize="none" style={s.input}/>
   <Text style={s.label}>LINK LABEL (OPTIONAL)</Text><TextInput value={announcement.link_label} onChangeText={v=>setAnnouncement(p=>({...p,link_label:v}))} placeholder="Visit page" placeholderTextColor="#A49AAF" style={s.input}/>
   <Text style={s.label}>LINK URL (OPTIONAL)</Text><TextInput value={announcement.link_url} onChangeText={v=>setAnnouncement(p=>({...p,link_url:v}))} placeholder="https://…" placeholderTextColor="#A49AAF" autoCapitalize="none" style={s.input}/>
   <View style={s.buttonRow}><Pressable style={[s.primary,{flex:1},saving&&s.disabled]} disabled={saving} onPress={saveAnnouncement}><Text style={s.primaryText}>{saving?"Saving…":editing?"Save changes":"Create announcement"}</Text></Pressable>{editing?<Pressable style={s.cancel} onPress={()=>{setEditing(null);setAnnouncement(blankA);}}><Text style={s.cancelText}>Cancel</Text></Pressable>:null}</View>
  </View>
  {announcements.map(a=><View key={a.id} style={s.item}><View style={{flex:1}}><Text style={s.itemTitle}>{a.title}</Text><Text style={s.itemSub} numberOfLines={3}>{a.body}</Text><Text style={s.itemSub}>{new Date(a.created_at).toLocaleDateString()}</Text></View><View style={s.controls}><Text style={s.status}>{a.is_active?"LIVE":"OFF"}</Text><Switch value={a.is_active} onValueChange={v=>toggleAnnouncement(a,v)} trackColor={{true:"#A78BFA",false:"#D9D3E2"}} thumbColor={a.is_active?P:"#fff"}/><Pressable onPress={()=>editAnnouncement(a)}><Text style={s.edit}>Edit</Text></Pressable><Pressable onPress={()=>deleteAnnouncement(a)}><Text style={s.delete}>Delete</Text></Pressable></View></View>)}
  {!announcements.length?<Text style={s.empty}>No announcements yet. Create the first one above.</Text>:null}
 </ScrollView>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:"#F7F4FC"},content:{padding:17,paddingTop:22,paddingBottom:55},center:{flex:1,alignItems:"center",justifyContent:"center",padding:25,backgroundColor:"#F7F4FC"},hero:{backgroundColor:"#24113F",padding:23,borderRadius:26},kicker:{fontSize:9,fontWeight:"900",letterSpacing:1.6,color:"#DCCBFA"},title:{fontSize:27,fontWeight:"900",letterSpacing:-.7,color:"#fff",marginTop:10},heroText:{fontSize:12,lineHeight:19,color:"#E8DDF8",marginTop:8},sectionHead:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:25,marginBottom:7},section:{fontSize:19,fontWeight:"900",color:"#24113F"},count:{fontSize:10,fontWeight:"800",color:P,backgroundColor:"#EEE7FA",paddingHorizontal:10,paddingVertical:6,borderRadius:20},help:{fontSize:11,lineHeight:18,color:"#746987",marginBottom:12},form:{backgroundColor:"#fff",borderRadius:20,borderWidth:1,borderColor:"#E9E1F1",padding:15,marginBottom:12},formTitle:{fontSize:14,fontWeight:"900",color:"#24113F",marginBottom:12},label:{fontSize:8,fontWeight:"900",letterSpacing:1,color:"#81768F",marginTop:11,marginBottom:6},input:{borderWidth:1,borderColor:"#E9E1F1",borderRadius:12,paddingHorizontal:12,paddingVertical:11,fontSize:12,color:"#24113F",backgroundColor:"#FCFBFE"},multiline:{minHeight:105},primary:{backgroundColor:P,borderRadius:13,paddingVertical:13,paddingHorizontal:15,alignItems:"center",marginTop:14},primaryText:{fontSize:11,fontWeight:"900",color:"#fff"},disabled:{opacity:.6},item:{flexDirection:"row",alignItems:"center",gap:12,backgroundColor:"#fff",borderRadius:17,borderWidth:1,borderColor:"#E9E1F1",padding:13,marginTop:9},itemTitle:{fontSize:12,fontWeight:"900",color:"#24113F"},itemSub:{fontSize:9,lineHeight:14,color:"#81768F",marginTop:4},controls:{alignItems:"center",gap:5},status:{fontSize:8,fontWeight:"900",letterSpacing:.8,color:P},delete:{fontSize:9,fontWeight:"800",color:"#B42342",padding:4},edit:{fontSize:9,fontWeight:"800",color:P,padding:4},buttonRow:{flexDirection:"row",alignItems:"center",gap:9},cancel:{padding:12,marginTop:14},cancelText:{fontSize:11,fontWeight:"800",color:"#746987"},empty:{fontSize:11,color:"#81768F",textAlign:"center",padding:20},error:{fontSize:10,color:"#A12B45",marginTop:12},muted:{fontSize:11,color:"#746987",textAlign:"center",marginTop:8}});
