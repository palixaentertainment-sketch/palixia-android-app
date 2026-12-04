import {useEffect,useState} from "react";
import {KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View,ActivityIndicator} from "react-native";
import {useRouter} from "expo-router";
import * as Linking from "expo-linking";
import {Ionicons} from "@expo/vector-icons";
import {supabase,supabaseConfigured} from "../lib/supabase";

function readCallback(url:string){
 const parsed=new URL(url);
 const hash=new URLSearchParams(parsed.hash.replace(/^#/,""));
 return {
  code:parsed.searchParams.get("code"),
  accessToken:parsed.searchParams.get("access_token")||hash.get("access_token"),
  refreshToken:parsed.searchParams.get("refresh_token")||hash.get("refresh_token"),
  error:parsed.searchParams.get("error_description")||hash.get("error_description")
 };
}

export default function ResetPassword(){
 const router=useRouter();
 const [ready,setReady]=useState(false);
 const [busy,setBusy]=useState(false);
 const [password,setPassword]=useState("");
 const [confirm,setConfirm]=useState("");
 const [show,setShow]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");

 useEffect(()=>{
  let active=true;
  async function handle(url:string|null){
   if(!url||!active)return;
   try{
    const data=readCallback(url);
    if(data.error)throw new Error(data.error);
    if(data.code){
     const {error:e}=await supabase.auth.exchangeCodeForSession(data.code);
     if(e)throw e;
    }else if(data.accessToken&&data.refreshToken){
     const {error:e}=await supabase.auth.setSession({access_token:data.accessToken,refresh_token:data.refreshToken});
     if(e)throw e;
    }
    if(active)setReady(true);
   }catch(e){if(active){setError(e instanceof Error?e.message:"This password reset link is invalid or has expired.");setReady(false);}}
  }
  Linking.getInitialURL().then(handle);
  const sub=Linking.addEventListener("url",event=>handle(event.url));
  const {data}=supabase.auth.getSession();
  data.then(({data:sessionData})=>{if(active&&sessionData.session)setReady(true);});
  return()=>{active=false;sub.remove();};
 },[]);

 async function save(){
  setError("");setNotice("");
  if(!supabaseConfigured){setError("Palixia is not connected to its authentication service.");return;}
  if(!ready){setError("Open the latest password reset link from your email first.");return;}
  if(password.length<8){setError("Choose a password with at least 8 characters.");return;}
  if(password!==confirm){setError("The passwords do not match.");return;}
  setBusy(true);
  const {error:e}=await supabase.auth.updateUser({password});
  setBusy(false);
  if(e){setError(e.message);return;}
  setNotice("Your password has been updated. You can now continue to Palixia.");
  setPassword("");setConfirm("");
 }
 return <KeyboardAvoidingView style={s.screen} behavior={Platform.OS==="ios"?"padding":undefined}>
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
   <Pressable onPress={()=>router.replace("/sign-in" as never)} style={s.back}><Ionicons name="arrow-back" size={18} color="#4C287B"/><Text style={s.backText}>Back to sign in</Text></Pressable>
   <View style={s.brand}><View style={s.brandIcon}><Ionicons name="book" size={21} color="#F2E9FF"/></View><Text style={s.brandName}>palixia</Text><Text style={s.brandTag}>A HOME FOR INDEPENDENT STORIES</Text></View>
   <View style={s.card}>
    <Text style={s.eyebrow}>ACCOUNT SECURITY</Text>
    <Text style={s.title}>Choose a new password.</Text>
    <Text style={s.subtitle}>Set a fresh password for your Palixia account. Use at least 8 characters.</Text>
    {!ready&&<View style={s.waitBox}><ActivityIndicator color="#6D28D9"/><Text style={s.waitText}>Checking your secure reset link…</Text></View>}
    <Text style={s.label}>NEW PASSWORD</Text>
    <View style={s.inputWrap}><Ionicons name="lock-closed-outline" size={18} color="#8A789E"/><TextInput value={password} onChangeText={setPassword} secureTextEntry={!show} placeholder="At least 8 characters" placeholderTextColor="#9B91AA" style={s.input} autoComplete="new-password"/><Pressable onPress={()=>setShow(!show)} style={s.eye}><Ionicons name={show?"eye-off-outline":"eye-outline"} size={19} color="#76668D"/></Pressable></View>
    <Text style={s.label}>CONFIRM PASSWORD</Text>
    <View style={s.inputWrap}><Ionicons name="shield-checkmark-outline" size={18} color="#8A789E"/><TextInput value={confirm} onChangeText={setConfirm} secureTextEntry={!show} placeholder="Enter it again" placeholderTextColor="#9B91AA" style={s.input} autoComplete="new-password"/></View>
    {!!error&&<View style={s.errorBox}><Ionicons name="alert-circle" size={17} color="#B4234D"/><Text style={s.errorText}>{error}</Text></View>}
    {!!notice&&<View style={s.successBox}><Ionicons name="checkmark-circle" size={17} color="#237A55"/><Text style={s.successText}>{notice}</Text></View>}
    <Pressable disabled={busy||!ready} onPress={save} style={[s.button,(busy||!ready)&&s.disabled]}>{busy?<ActivityIndicator color="#FFFFFF"/>:<><Text style={s.buttonText}>Update password</Text><Ionicons name="arrow-forward" size={18} color="#FFFFFF"/></>}</Pressable>
    {!!notice&&<Pressable onPress={()=>router.replace("/sign-in" as never)} style={s.signin}><Text style={s.signinText}>Return to sign in</Text></Pressable>}
   </View>
   <Text style={s.footer}>Keep your account secure. Never share your password.</Text>
  </ScrollView>
 </KeyboardAvoidingView>;
}

const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#F8F5FC"},
 content:{flexGrow:1,width:"100%",maxWidth:520,alignSelf:"center",padding:22,paddingTop:Platform.OS==="ios"?24:32,justifyContent:"center"},
 back:{minHeight:44,flexDirection:"row",alignItems:"center",gap:8,marginBottom:23},
 backText:{fontSize:12,fontWeight:"800",color:"#4C287B"},
 brand:{backgroundColor:"#29104E",borderRadius:24,padding:23,alignItems:"center",marginBottom:27,elevation:4},
 brandIcon:{width:43,height:43,borderRadius:14,backgroundColor:"#6B42A0",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#9D7BC7"},
 brandName:{fontSize:34,fontWeight:"900",letterSpacing:-1.8,color:"#FFFFFF",marginTop:8},
 brandTag:{fontSize:8,fontWeight:"900",letterSpacing:1.4,color:"#D8C7EF",marginTop:3},
 card:{backgroundColor:"#FFFFFF",borderRadius:22,padding:20,borderWidth:1,borderColor:"#E9E0F1",gap:12,elevation:2},
 eyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1.5,color:"#7545B2"},
 title:{fontSize:27,lineHeight:33,fontWeight:"900",letterSpacing:-.9,color:"#24113F",marginTop:1},
 subtitle:{fontSize:12,lineHeight:19,color:"#716582",marginBottom:7},
 waitBox:{flexDirection:"row",alignItems:"center",gap:10,padding:12,borderRadius:12,backgroundColor:"#F6F1FC"},
 waitText:{fontSize:10,color:"#6F5A89"},
 label:{fontSize:9,fontWeight:"900",letterSpacing:1,color:"#59466F",marginTop:3},
 inputWrap:{height:51,borderRadius:13,borderWidth:1,borderColor:"#E7E0ED",backgroundColor:"#FCFBFE",paddingHorizontal:13,flexDirection:"row",alignItems:"center",gap:10},
 input:{flex:1,minWidth:0,height:"100%",fontSize:12,color:"#291943",paddingVertical:0},
 eye:{width:34,height:42,alignItems:"center",justifyContent:"center"},
 errorBox:{flexDirection:"row",alignItems:"flex-start",gap:8,padding:11,borderRadius:11,backgroundColor:"#FFF1F3",borderWidth:1,borderColor:"#F5D4DB"},
 errorText:{flex:1,fontSize:10,lineHeight:16,color:"#8E2441"},
 successBox:{flexDirection:"row",alignItems:"flex-start",gap:8,padding:11,borderRadius:11,backgroundColor:"#EFFAF4",borderWidth:1,borderColor:"#D0EBDD"},
 successText:{flex:1,fontSize:10,lineHeight:16,color:"#246747"},
 button:{height:53,borderRadius:14,backgroundColor:"#5C25A6",flexDirection:"row",alignItems:"center",justifyContent:"center",gap:12,marginTop:5},
 buttonText:{fontSize:12,fontWeight:"900",color:"#FFFFFF"},
 disabled:{opacity:.55},
 signin:{alignItems:"center",padding:10},
 signinText:{fontSize:11,fontWeight:"900",color:"#6733A7"},
 footer:{fontSize:9,color:"#978AA6",textAlign:"center",marginTop:24}
});