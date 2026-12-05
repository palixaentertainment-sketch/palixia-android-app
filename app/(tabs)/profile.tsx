import {Alert,Pressable,ScrollView,StyleSheet,Text,View} from "react-native";
import {useEffect,useState} from "react";
import {useRouter} from "expo-router";
import {Ionicons} from "@expo/vector-icons";
import {supabase} from "../../lib/supabase";
import {useAuth} from "../../providers/AuthProvider";

type MenuItem={label:string;detail?:string;icon:string;route:string};
const READER_ITEMS:MenuItem[]=[
 {label:"My library",detail:"Your saved stories and reading progress",icon:"bookmarks-outline",route:"/(tabs)/library"},
 {label:"Discover stories",detail:"Find your next favourite read",icon:"compass-outline",route:"/(tabs)/discover"},
 {label:"Browse authors",detail:"Meet writers on Palixia",icon:"people-outline",route:"/authors"},
 {label:"Reading groups",detail:"Read and discuss together",icon:"chatbubbles-outline",route:"/groups"},
 {label:"Community",detail:"Join conversations and share ideas",icon:"planet-outline",route:"/(tabs)/community"},
 {label:"Palixia Fridays",detail:"Weekly clues and community activities",icon:"calendar-outline",route:"/fridays"},
 {label:"Offline library",detail:"Stories you've saved for offline reading",icon:"cloud-download-outline",route:"/offline"},
 {label:"My 2026 reading year",detail:"Your personal reading recap",icon:"sparkles-outline",route:"/wrapped"}
];
const CREATOR_ITEMS:MenuItem[]=[
 {label:"My writing studio",detail:"Books, chapters and drafts",icon:"create-outline",route:"/writing"},
 {label:"Author earnings",detail:"Your Sparks earnings and activity",icon:"wallet-outline",route:"/earnings"},
 {label:"Sparks wallet",detail:"Balance, top-ups and reader support",icon:"flash-outline",route:"/sparks"}
];
const ABOUT_ITEMS:MenuItem[]=[
 {label:"Messages from Palixia",detail:"Contact and replies from our team",icon:"mail-outline",route:"/messages"},
 {label:"Notifications",detail:"Updates about your activity",icon:"notifications-outline",route:"/notifications"},
 {label:"Short Story Challenge",detail:"Read the challenge details",icon:"trophy-outline",route:"/info/short-story-challenge"},
 {label:"Roadmap",detail:"What we're working on",icon:"map-outline",route:"/info/roadmap"},
 {label:"Help centre",detail:"Get help using Palixia",icon:"help-circle-outline",route:"/info/help"},
 {label:"About Palixia",detail:"Our story and what we stand for",icon:"heart-outline",route:"/info/about"},
 {label:"Policies & guidelines",detail:"Terms, privacy and community rules",icon:"document-text-outline",route:"/policies"}
];
function MenuSection({title,items,onSelect}:{title:string;items:MenuItem[];onSelect:(route:string)=>void}){
 return <View style={s.section}><Text style={s.sectionTitle}>{title}</Text><View style={s.menuCard}>{items.map((item,index)=><Pressable key={item.label} onPress={()=>onSelect(item.route)} style={[s.menuRow,index!==items.length-1&&s.menuDivider]}><View style={s.menuIcon}><Ionicons name={item.icon as never} size={19} color="#6D28D9"/></View><View style={s.menuCopy}><Text style={s.menuLabel}>{item.label}</Text>{!!item.detail&&<Text style={s.menuDetail}>{item.detail}</Text>}</View><Ionicons name="chevron-forward" size={17} color="#9A8BAE"/></Pressable>)}</View></View>;
}
export default function Profile(){
 const router=useRouter();const {session}=useAuth();const email=session?.user.email||"";const [isAdmin,setIsAdmin]=useState(false);
 useEffect(()=>{let alive=true;if(session)supabase.from("profiles").select("role,status").eq("id",session.user.id).maybeSingle().then(r=>{if(alive)setIsAdmin(r.data?.role==="admin"&&r.data?.status==="active");});else setIsAdmin(false);return()=>{alive=false};},[session?.user.id]);
 async function logout(){const {error}=await supabase.auth.signOut();if(error)Alert.alert("Could not sign out",error.message);else router.replace("/sign-in");}
 return <ScrollView style={s.screen} contentContainerStyle={s.content}>
  <View style={s.heading}><Text style={s.eyebrow}>YOUR PALIXIA SPACE</Text><Text style={s.title}>Profile</Text><Text style={s.subtitle}>Everything you need for your reading and writing life.</Text></View>
  {!session?<View style={s.guestCard}><View style={s.guestIcon}><Ionicons name="person-circle-outline" size={34} color="#6D28D9"/></View><Text style={s.guestTitle}>Make Palixia yours.</Text><Text style={s.guestText}>Sign in to keep your library, follow writers, join conversations and publish your own stories.</Text><Pressable style={s.primary} onPress={()=>router.push("/sign-in")}><Text style={s.primaryText}>Log in or create an account</Text><Ionicons name="arrow-forward" size={17} color="#FFFFFF"/></Pressable><Text style={s.freeNote}>Free to join · Free to read</Text></View>:<>
   <View style={s.accountCard}><View style={s.accountTop}><View style={s.avatar}><Text style={s.avatarText}>{email[0]?.toUpperCase()||"P"}</Text></View><View style={s.accountCopy}><Text style={s.accountLabel}>SIGNED IN AS</Text><Text style={s.email} numberOfLines={1}>{email}</Text><Text style={s.accountHint}>Your Palixia account is connected.</Text></View><View style={s.onlineDot}/></View><View style={s.accountFoot}><Ionicons name="shield-checkmark-outline" size={14} color="#D7B85A"/><Text style={s.accountFootText}>Your account and reading activity</Text></View></View>
   {isAdmin&&<Pressable style={s.adminCard} onPress={()=>router.push("/admin")}><View style={s.adminIcon}><Ionicons name="settings-outline" size={19} color="#FFFFFF"/></View><View style={{flex:1}}><Text style={s.adminTitle}>Admin control room</Text><Text style={s.adminText}>Manage Palixia operations</Text></View><Ionicons name="arrow-forward" size={18} color="#FFFFFF"/></Pressable>}
   <MenuSection title="READ & DISCOVER" items={READER_ITEMS} onSelect={route=>router.push(route as never)}/>
   <MenuSection title="YOUR CREATOR SPACE" items={CREATOR_ITEMS} onSelect={route=>router.push(route as never)}/>
   <MenuSection title="PALIXIA & SUPPORT" items={ABOUT_ITEMS} onSelect={route=>router.push(route as never)}/>
   <Pressable style={s.signOut} onPress={()=>Alert.alert("Sign out","Are you sure you want to sign out?",[{text:"Cancel",style:"cancel"},{text:"Sign out",style:"destructive",onPress:logout}])}><Ionicons name="log-out-outline" size={18} color="#A52D50"/><Text style={s.signOutText}>Sign out</Text></Pressable>
  </>}
  <Text style={s.footer}>PALIXIA  ·  READ · PUBLISH · CONNECT</Text>
 </ScrollView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#F7F4FC"},content:{paddingHorizontal:18,paddingTop:27,paddingBottom:108},
 heading:{marginBottom:21},eyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1.7,color:"#6D28D9"},title:{fontSize:32,fontWeight:"900",letterSpacing:-1,color:"#24113F",marginTop:7},subtitle:{fontSize:12,lineHeight:19,color:"#746987",marginTop:5},
 accountCard:{backgroundColor:"#35106F",borderRadius:24,borderWidth:1,borderColor:"#4D2A78",padding:19,shadowColor:"#24113F",shadowOpacity:.14,shadowRadius:17,shadowOffset:{width:0,height:7},elevation:4},
 accountTop:{flexDirection:"row",alignItems:"center",gap:13},avatar:{width:54,height:54,borderRadius:27,backgroundColor:"#D7B85A",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#E8D58B"},avatarText:{fontSize:21,fontWeight:"900",color:"#35106F"},accountCopy:{flex:1},accountLabel:{fontSize:8,fontWeight:"900",letterSpacing:1.3,color:"#DCCBFA"},email:{fontSize:13,fontWeight:"800",color:"#FFFFFF",marginTop:4},accountHint:{fontSize:10,color:"#E4D9F4",marginTop:4},onlineDot:{width:9,height:9,borderRadius:5,backgroundColor:"#37A879"},
 accountFoot:{flexDirection:"row",alignItems:"center",gap:7,borderTopWidth:1,borderTopColor:"#674A88",marginTop:15,paddingTop:12},accountFootText:{fontSize:10,color:"#E4D9F4"},
 adminCard:{marginTop:14,padding:15,borderRadius:18,backgroundColor:"#35106F",flexDirection:"row",alignItems:"center",gap:12},adminIcon:{width:38,height:38,borderRadius:13,backgroundColor:"#FFFFFF22",alignItems:"center",justifyContent:"center"},adminTitle:{fontSize:13,fontWeight:"800",color:"#FFFFFF"},adminText:{fontSize:10,color:"#DCCBFA",marginTop:3},
 section:{marginTop:23},sectionTitle:{fontSize:9,fontWeight:"900",letterSpacing:1.5,color:"#8A7C9D",marginBottom:9,marginLeft:3},menuCard:{backgroundColor:"#FFFFFF",borderRadius:19,borderWidth:1,borderColor:"#E9E1F1",paddingHorizontal:13,shadowColor:"#24113F",shadowOpacity:.035,shadowRadius:10,shadowOffset:{width:0,height:3},elevation:1},menuRow:{minHeight:66,flexDirection:"row",alignItems:"center",gap:12,paddingVertical:10},menuDivider:{borderBottomWidth:1,borderBottomColor:"#F0EAF6"},menuIcon:{width:38,height:38,borderRadius:13,backgroundColor:"#F3EDFB",alignItems:"center",justifyContent:"center"},menuCopy:{flex:1},menuLabel:{fontSize:12,fontWeight:"800",color:"#24113F"},menuDetail:{fontSize:9.5,color:"#827691",marginTop:4},
 guestCard:{backgroundColor:"#FFFFFF",borderRadius:24,borderWidth:1,borderColor:"#E9E1F1",padding:22,alignItems:"center",shadowColor:"#24113F",shadowOpacity:.06,shadowRadius:15,shadowOffset:{width:0,height:6},elevation:2},guestIcon:{width:68,height:68,borderRadius:22,backgroundColor:"#F1EAFB",alignItems:"center",justifyContent:"center",marginBottom:14},guestTitle:{fontSize:20,fontWeight:"900",color:"#24113F"},guestText:{fontSize:12,lineHeight:19,color:"#746987",textAlign:"center",marginTop:8},primary:{width:"100%",minHeight:50,backgroundColor:"#5B21B6",borderRadius:15,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,marginTop:19},primaryText:{fontSize:12,fontWeight:"800",color:"#FFFFFF"},freeNote:{fontSize:9,color:"#8A7C9D",marginTop:12,fontWeight:"700"},
 signOut:{marginTop:25,minHeight:49,borderWidth:1,borderColor:"#E7C9D3",backgroundColor:"#FFF9FB",borderRadius:15,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9},signOutText:{fontSize:12,fontWeight:"800",color:"#A52D50"},footer:{fontSize:8,letterSpacing:1.4,fontWeight:"800",color:"#A397B2",textAlign:"center",marginTop:28}
});