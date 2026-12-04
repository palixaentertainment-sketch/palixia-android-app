import {Alert,Pressable,ScrollView,StyleSheet,Text,View} from "react-native";
import {useEffect,useState} from "react";
import {useRouter} from "expo-router";
import {supabase} from "../../lib/supabase";
import {useAuth} from "../../providers/AuthProvider";
export default function Profile(){
 const router=useRouter();const {session}=useAuth();const email=session?.user.email||"";const [isAdmin,setIsAdmin]=useState(false);useEffect(()=>{let alive=true;if(session)supabase.from("profiles").select("role,status").eq("id",session.user.id).maybeSingle().then(r=>{if(alive)setIsAdmin(r.data?.role==="admin"&&r.data?.status==="active");});else setIsAdmin(false);return()=>{alive=false};},[session?.user.id]);
 async function logout(){const {error}=await supabase.auth.signOut();if(error)Alert.alert("Could not sign out",error.message);else router.replace("/sign-in");}
 return <ScrollView style={s.screen} contentContainerStyle={s.content}><Text style={s.kicker}>YOUR PALIXIA ACCOUNT</Text><Text style={s.title}>Your profile</Text>
 {!session?<View style={s.card}><Text style={s.cardTitle}>Welcome to Palixia.</Text><Text style={s.note}>Sign in or create an account to save books, follow writers and join the community.</Text><Pressable style={s.primary} onPress={()=>router.push("/sign-in")}><Text style={s.primaryText}>Log in or sign up</Text></Pressable></View>:<>
 <View style={s.profileCard}><View style={s.avatar}><Text style={s.avatarText}>{email[0]?.toUpperCase()||"P"}</Text></View><Text style={s.email}>{email}</Text><Text style={s.note}>Your Palixia account is connected to this app.</Text></View>
 <Text style={s.section}>Your account</Text>
 {isAdmin&&<Pressable style={s.row} onPress={()=>router.push("/admin")}><Text style={s.rowTitle}>Admin control room</Text><Text style={s.arrow}>›</Text></Pressable>}
 <Pressable style={s.row} onPress={()=>router.push("/notifications")}><Text style={s.rowTitle}>Notifications</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/messages")}><Text style={s.rowTitle}>Messages from Palixia</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/groups")}><Text style={s.rowTitle}>Reading groups</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/fridays")}><Text style={s.rowTitle}>Palixia Fridays</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/offline")}><Text style={s.rowTitle}>Offline library</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/info/short-story-challenge")}><Text style={s.rowTitle}>Short Story Challenge</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/info/roadmap")}><Text style={s.rowTitle}>Roadmap</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/info/help")}><Text style={s.rowTitle}>Help centre</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/info/about")}><Text style={s.rowTitle}>About Palixia</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/wrapped")}><Text style={s.rowTitle}>My 2026 reading year</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/policies")}><Text style={s.rowTitle}>Policies & guidelines</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/(tabs)/library")}><Text style={s.rowTitle}>My library</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/writing")}><Text style={s.rowTitle}>My Writing</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/earnings")}><Text style={s.rowTitle}>Author earnings</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/sparks")}><Text style={s.rowTitle}>Sparks wallet</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/(tabs)/discover")}><Text style={s.rowTitle}>Discover stories</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/authors")}><Text style={s.rowTitle}>Browse authors</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.row} onPress={()=>router.push("/(tabs)/community")}><Text style={s.rowTitle}>Community</Text><Text style={s.arrow}>›</Text></Pressable>
 <Pressable style={s.signOut} onPress={()=>Alert.alert("Sign out","Are you sure you want to sign out?",[{text:"Cancel",style:"cancel"},{text:"Sign out",style:"destructive",onPress:logout}])}><Text style={s.signOutText}>Sign out</Text></Pressable>
 </>}
 </ScrollView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#F7F4FC"},content:{padding:18,paddingTop:25,paddingBottom:40},kicker:{fontSize:9,fontWeight:"800",letterSpacing:1.4,color:"#6D28D9"},title:{fontSize:28,fontWeight:"900",letterSpacing:-.6,color:"#24113F",marginTop:8},card:{marginTop:22,padding:18,borderWidth:1,borderColor:"#E9E1F1",borderRadius:16,backgroundColor:"#FFFFFF"},cardTitle:{fontSize:18,fontWeight:"800",color:"#24113F"},note:{fontSize:12,lineHeight:19,color:"#746987",marginTop:8},primary:{backgroundColor:"#5B21B6",padding:13,borderRadius:13,alignItems:"center",marginTop:16},primaryText:{color:"#FFFFFF",fontSize:12,fontWeight:"700"},profileCard:{marginTop:22,padding:20,alignItems:"center",borderWidth:1,borderColor:"#E9E1F1",borderRadius:16,backgroundColor:"#FFFFFF"},avatar:{width:64,height:64,borderRadius:36,backgroundColor:"#F0E9FA",alignItems:"center",justifyContent:"center"},avatarText:{fontSize:25,fontWeight:"900",color:"#6D28D9"},email:{fontSize:15,fontWeight:"800",color:"#24113F",marginTop:12},section:{fontSize:17,fontWeight:"800",color:"#24113F",marginTop:25,marginBottom:10},row:{paddingVertical:15,borderBottomWidth:1,borderBottomColor:"#E7DEFA",flexDirection:"row",justifyContent:"space-between"},rowTitle:{fontSize:13,fontWeight:"600",color:"#24113F"},arrow:{fontSize:22,color:"#6D28D9",marginTop:-5},signOut:{marginTop:25,padding:14,borderWidth:1,borderColor:"#B91C45",borderRadius:13,alignItems:"center"},signOutText:{fontSize:13,fontWeight:"700",color:"#B91C45"}});