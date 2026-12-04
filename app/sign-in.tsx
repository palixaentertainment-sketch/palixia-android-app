import {useState} from "react";
import {useLocalSearchParams,useRouter} from "expo-router";
import {Alert,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import {supabase,supabaseConfigured} from "../lib/supabase";
WebBrowser.maybeCompleteAuthSession();

function GoogleMark(){return <Text style={s.googleG}>G</Text>;}
export default function SignIn(){
 const router=useRouter();const params=useLocalSearchParams<{returnTo?:string}>();const returnTo=params.returnTo&&params.returnTo.startsWith("/")&&!params.returnTo.startsWith("//")?params.returnTo:"/(tabs)";
 const [email,setEmail]=useState("");const [password,setPassword]=useState("");const [name,setName]=useState("");const [register,setRegister]=useState(false);const [busy,setBusy]=useState(false);
 async function submit(){
  if(!supabaseConfigured){Alert.alert("Connection needed","Palixia's Supabase public key is not configured in this build.");return;}
  if(!email.trim()||password.length<6){Alert.alert("Check your details","Enter your email and a password of at least 6 characters.");return;}
  setBusy(true);
  const result=register?await supabase.auth.signUp({email:email.trim(),password,options:{data:{name:name.trim()}}}):await supabase.auth.signInWithPassword({email:email.trim(),password});
  setBusy(false);
  if(result.error)Alert.alert("Authentication failed",result.error.message);
  else if(register&&!result.data.session)Alert.alert("Check your email","Confirm your email address, then sign in.");
  else if(result.data.session)router.replace(returnTo as never);
 }
 async function google(){
  if(!supabaseConfigured){Alert.alert("Connection needed","Palixia's Supabase public key is not configured in this build.");return;}
  setBusy(true);
  try{
   const redirectTo=Linking.createURL("auth/callback");
   const {data,error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo,skipBrowserRedirect:true,queryParams:{prompt:"select_account"}}});
   if(error)throw error;if(!data.url)throw new Error("Supabase did not return a Google sign-in link.");
   const result=await WebBrowser.openAuthSessionAsync(data.url,redirectTo);
   if(result.type==="success"){
    const callback=new URL(result.url);const code=callback.searchParams.get("code");
    if(code){const {error:exchangeError}=await supabase.auth.exchangeCodeForSession(code);if(exchangeError)throw exchangeError;router.replace(returnTo as never);}
    else {const hash=new URLSearchParams(result.url.split("#")[1]||"");const access_token=hash.get("access_token");const refresh_token=hash.get("refresh_token");if(access_token&&refresh_token){const {error:sessionError}=await supabase.auth.setSession({access_token,refresh_token});if(sessionError)throw sessionError;router.replace(returnTo as never);}else throw new Error("Google did not return a sign-in session.");}
   }
  }catch(e){Alert.alert("Google sign-in failed",e instanceof Error?e.message:"Please try again.");}
  finally{setBusy(false);}
 }
 return <KeyboardAvoidingView style={s.screen} behavior={Platform.OS==="ios"?"padding":undefined}><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <View style={s.logoBlock}><Text style={s.logo}>palixia</Text><Text style={s.tagline}>READ · PUBLISH · CONNECT</Text></View>
  <Text style={s.eyebrow}>WELCOME TO PALIXIA</Text><Text style={s.title}>{register?"Create your account":"Log in"}</Text><Text style={s.sub}>{register?"Join a home for independent stories.":"Continue discovering stories and writers you love."}</Text>
  <Pressable disabled={busy} onPress={google} style={[s.google,busy&&s.disabled]}><GoogleMark/><Text style={s.googleText}>{busy?"Please wait…":"Continue with Google"}</Text></Pressable>
  <View style={s.separator}><View style={s.line}/><Text style={s.or}>OR</Text><View style={s.line}/></View>
  <View style={s.form}>
   {register&&<View style={s.field}><Text style={s.label}>Name</Text><TextInput value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor="#8A8099" style={s.input} autoCapitalize="words"/></View>}
   <View style={s.field}><Text style={s.label}>Email</Text><TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor="#8A8099" style={s.input} autoCapitalize="none" keyboardType="email-address" autoComplete="email"/></View>
   <View style={s.field}><Text style={s.label}>Password</Text><TextInput value={password} onChangeText={setPassword} placeholder="At least 6 characters" placeholderTextColor="#8A8099" style={s.input} secureTextEntry autoComplete={register?"new-password":"current-password"}/></View>
   <Pressable disabled={busy} onPress={submit} style={[s.primary,busy&&s.disabled]}><Text style={s.primaryText}>{busy?"Please wait…":register?"Create account":"Log in"}</Text></Pressable>
  </View>
  <Pressable disabled={busy} onPress={()=>setRegister(!register)}><Text style={s.switch}>{register?"Already have an account? Log in":"New to Palixia? Create an account"}</Text></Pressable>
  <Text style={s.legal}>Free to join. Free to read.</Text>
 </ScrollView></KeyboardAvoidingView>;
}
const s=StyleSheet.create({
screen:{flex:1,backgroundColor:"#FFFFFF"},content:{flexGrow:1,justifyContent:"center",paddingHorizontal:23,paddingTop:30,paddingBottom:35,width:"100%",maxWidth:500,alignSelf:"center"},
logoBlock:{alignItems:"center",marginBottom:34},logo:{fontSize:42,fontWeight:"900",letterSpacing:-2,color:"#2E1065"},tagline:{fontSize:9,letterSpacing:1.8,color:"#655B80",fontWeight:"700",marginTop:2},
eyebrow:{fontSize:9,fontWeight:"800",letterSpacing:1.5,color:"#6D28D9",textAlign:"center"},title:{fontSize:30,fontWeight:"900",letterSpacing:-.6,color:"#1B1033",textAlign:"center",marginTop:8},sub:{fontSize:13,lineHeight:20,color:"#655B80",textAlign:"center",marginTop:8,marginBottom:22},
google:{minHeight:49,borderWidth:1,borderColor:"#E7DEFA",backgroundColor:"#FFFFFF",borderRadius:6,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:11},googleG:{fontSize:19,fontWeight:"900",color:"#4285F4"},googleText:{fontSize:13,fontWeight:"700",color:"#1B1033"},disabled:{opacity:.55},
separator:{flexDirection:"row",alignItems:"center",gap:12,marginVertical:19},line:{height:1,backgroundColor:"#E7DEFA",flex:1},or:{fontSize:9,fontWeight:"800",letterSpacing:1,color:"#655B80"},
form:{padding:16,backgroundColor:"#FAF8FF",borderWidth:1,borderColor:"#E7DEFA",borderRadius:8,gap:13},field:{gap:6},label:{fontSize:12,fontWeight:"700",color:"#1B1033"},input:{height:46,borderWidth:1,borderColor:"#E7DEFA",borderRadius:6,backgroundColor:"#FFFFFF",paddingHorizontal:12,color:"#1B1033",fontSize:13},primary:{height:47,backgroundColor:"#6D28D9",borderRadius:6,alignItems:"center",justifyContent:"center",marginTop:3},primaryText:{color:"#FFFFFF",fontSize:13,fontWeight:"800"},switch:{fontSize:12,color:"#6D28D9",fontWeight:"700",textAlign:"center",marginTop:22},legal:{fontSize:10,color:"#655B80",textAlign:"center",marginTop:28}
});