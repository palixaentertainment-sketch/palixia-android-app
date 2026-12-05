import {useState} from "react";
import {useLocalSearchParams,useRouter} from "expo-router";
import {ActivityIndicator,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import {Ionicons,FontAwesome5} from "@expo/vector-icons";
import {supabase,supabaseConfigured} from "../lib/supabase";
WebBrowser.maybeCompleteAuthSession();

type Mode="login"|"register"|"forgot";
const validEmail=(value:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export default function SignIn(){
 const router=useRouter();
 const params=useLocalSearchParams<{returnTo?:string}>();
 const returnTo=params.returnTo&&params.returnTo.startsWith("/")&&!params.returnTo.startsWith("//")?params.returnTo:"/(tabs)";
 const [mode,setMode]=useState<Mode>("login");
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [name,setName]=useState("");
 const [showPassword,setShowPassword]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const isRegister=mode==="register";

 function changeMode(next:Mode){setMode(next);setError("");setNotice("");}
 async function submit(){
  setError("");setNotice("");
  if(!supabaseConfigured){setError("Palixia is not connected to its authentication service in this build.");return;}
  if(!validEmail(email)){setError("Enter a valid email address to continue.");return;}
  if(mode==="forgot"){
   setBusy(true);
   const {error:e}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:Linking.createURL("reset-password")});
   setBusy(false);
   if(e)setError(e.message);else setNotice("If an account exists for this email, a password reset link has been sent. Check your inbox and spam folder.");
   return;
  }
  if(password.length<6){setError("Your password must contain at least 6 characters.");return;}
  if(isRegister&&!name.trim()){setError("Add the name you want readers to see.");return;}
  setBusy(true);
  try{
   const result=isRegister
    ?await supabase.auth.signUp({email:email.trim(),password,options:{data:{name:name.trim(),full_name:name.trim()}}})
    :await supabase.auth.signInWithPassword({email:email.trim(),password});
   if(result.error){setError(result.error.message);return;}
   if(isRegister&&!result.data.session){setNotice("Your account is almost ready. Confirm your email using the link we sent, then return here to log in.");changeMode("login");setNotice("Your account is almost ready. Confirm your email using the link we sent, then log in.");return;}
   if(result.data.session)router.replace(returnTo as never);
  }catch(e){setError(e instanceof Error?e.message:"Something went wrong. Please try again.");}
  finally{setBusy(false);}
 }
 async function google(){
  setError("");setNotice("");
  if(!supabaseConfigured){setError("Palixia is not connected to its authentication service in this build.");return;}
  setBusy(true);
  try{
   const redirectTo=Linking.createURL("auth/callback");
   const {data,error:e}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo,skipBrowserRedirect:true,queryParams:{prompt:"select_account"}}});
   if(e)throw e;
   if(!data.url)throw new Error("Google sign-in is not available right now.");
   const result=await WebBrowser.openAuthSessionAsync(data.url,redirectTo);
   if(result.type==="success"){
    const callback=new URL(result.url);const code=callback.searchParams.get("code");
    if(code){const {error:exchangeError}=await supabase.auth.exchangeCodeForSession(code);if(exchangeError)throw exchangeError;router.replace(returnTo as never);}
    else{
     const hash=new URLSearchParams(result.url.split("#")[1]||"");
     const access_token=hash.get("access_token");const refresh_token=hash.get("refresh_token");
     if(access_token&&refresh_token){const {error:sessionError}=await supabase.auth.setSession({access_token,refresh_token});if(sessionError)throw sessionError;router.replace(returnTo as never);}
     else throw new Error("Google did not return a sign-in session. Please try again.");
    }
   }
  }catch(e){setError(e instanceof Error?e.message:"Google sign-in failed. Please try again.");}
  finally{setBusy(false);}
 }

 const title=mode==="register"?"Your next chapter starts here.":mode==="forgot"?"Let’s get you back in.":"Good stories bring us together.";
 const subtitle=mode==="register"?"Create an account and find your place in the Palixia reading community.":mode==="forgot"?"Enter the email address linked to your account.":"Sign in to continue reading, follow writers and keep your library close.";

 return <KeyboardAvoidingView style={s.screen} behavior={Platform.OS==="ios"?"padding":undefined}>
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
   <View style={s.topRow}>
    <Pressable onPress={()=>router.replace("/(tabs)" as never)} style={s.backButton}><Ionicons name="arrow-back" size={18} color="#32145E"/><Text style={s.backText}>Explore Palixia</Text></Pressable>
    <Text style={s.topNote}>READ · PUBLISH · CONNECT</Text>
   </View>
   <View style={s.brandPanel}>
    <View style={s.orbitOne}/><View style={s.orbitTwo}/>
    <View style={s.brandTop}><View style={s.brandMark}><Ionicons name="book" size={20} color="#F1E9FF"/></View><Text style={s.brandName}>palixia</Text></View>
    <Text style={s.brandLine}>A home for independent stories.</Text>
    <View style={s.brandBottom}><View style={s.brandPill}><View style={s.dot}/><Text style={s.brandPillText}>OPEN TO EVERY STORY</Text></View><Text style={s.brandCaption}>Discover voices. Find your next favourite.</Text></View>
   </View>
   <View style={s.headingBlock}>
    <Text style={s.eyebrow}>{mode==="register"?"YOUR READING LIFE, REIMAGINED":mode==="forgot"?"ACCOUNT RECOVERY":"WELCOME BACK"}</Text>
    <Text style={s.title}>{title}</Text>
    <Text style={s.subtitle}>{subtitle}</Text>
   </View>
   {mode!=="forgot"&&<Pressable disabled={busy} onPress={google} style={[s.googleButton,busy&&s.disabled]}>
    <View style={s.googleIcon}><FontAwesome5 name="google" size={17} color="#4285F4"/></View><Text style={s.googleText}>Continue with Google</Text><Ionicons name="arrow-forward" size={17} color="#4D376E"/>
   </Pressable>}
   {mode!=="forgot"&&<View style={s.dividerRow}><View style={s.divider}/><Text style={s.dividerText}>OR USE YOUR EMAIL</Text><View style={s.divider}/></View>}
   <View style={s.formCard}>
    {isRegister&&<View style={s.field}><Text style={s.label}>DISPLAY NAME</Text><View style={s.inputWrap}><Ionicons name="person-outline" size={18} color="#88779F"/><TextInput value={name} onChangeText={setName} placeholder="What should we call you?" placeholderTextColor="#9B91AA" style={s.input} autoCapitalize="words" returnKeyType="next"/></View></View>}
    <View style={s.field}><Text style={s.label}>EMAIL ADDRESS</Text><View style={s.inputWrap}><Ionicons name="mail-outline" size={18} color="#88779F"/><TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor="#9B91AA" style={s.input} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" returnKeyType="next"/></View></View>
    {mode!=="forgot"&&<View style={s.field}><View style={s.labelRow}><Text style={s.label}>PASSWORD</Text>{!isRegister&&<Pressable onPress={()=>changeMode("forgot")} hitSlop={8}><Text style={s.forgot}>Forgot password?</Text></Pressable>}</View><View style={s.inputWrap}><Ionicons name="lock-closed-outline" size={18} color="#88779F"/><TextInput value={password} onChangeText={setPassword} placeholder={isRegister?"At least 6 characters":"Your password"} placeholderTextColor="#9B91AA" style={s.input} secureTextEntry={!showPassword} autoComplete={isRegister?"new-password":"current-password"} textContentType={isRegister?"newPassword":"password"} returnKeyType="go" onSubmitEditing={submit}/><Pressable onPress={()=>setShowPassword(!showPassword)} hitSlop={10} style={s.eye}><Ionicons name={showPassword?"eye-off-outline":"eye-outline"} size={19} color="#76668D"/></Pressable></View></View>}
    {!!error&&<View style={s.messageError}><Ionicons name="alert-circle" size={17} color="#B4234D"/><Text style={s.errorText}>{error}</Text></View>}
    {!!notice&&<View style={s.messageSuccess}><Ionicons name="checkmark-circle" size={17} color="#237A55"/><Text style={s.successText}>{notice}</Text></View>}
    <Pressable disabled={busy} onPress={submit} style={({pressed})=>[s.primary,busy&&s.disabled,pressed&&s.pressed]}>
     {busy?<ActivityIndicator color="#FFFFFF"/>:<><Text style={s.primaryText}>{mode==="register"?"Create my account":mode==="forgot"?"Send reset link":"Sign in to Palixia"}</Text><Ionicons name="arrow-forward" size={18} color="#FFFFFF"/></>}
    </Pressable>
   </View>
   <View style={s.switchRow}>
    {mode==="forgot"?<><Text style={s.switchMuted}>Remembered your password?</Text><Pressable onPress={()=>changeMode("login")}><Text style={s.switchAction}>Back to sign in</Text></Pressable></>:isRegister?<><Text style={s.switchMuted}>Already part of Palixia?</Text><Pressable onPress={()=>changeMode("login")}><Text style={s.switchAction}>Sign in</Text></Pressable></>:<><Text style={s.switchMuted}>New to Palixia?</Text><Pressable onPress={()=>changeMode("register")}><Text style={s.switchAction}>Create an account</Text></Pressable></>}
   </View>
   <View style={s.footer}><Text style={s.footerStrong}>Free to publish. Free to read.</Text><Text style={s.footerSmall}>Your stories and reading journey, all in one place.</Text></View>
  </ScrollView>
 </KeyboardAvoidingView>;
}

const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#F8F5FC"},
 content:{flexGrow:1,width:"100%",maxWidth:520,alignSelf:"center",paddingHorizontal:22,paddingTop:Platform.OS==="ios"?22:30,paddingBottom:34},
 topRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:20},
 backButton:{minHeight:42,flexDirection:"row",alignItems:"center",gap:7,paddingRight:10},
 backText:{fontSize:12,fontWeight:"700",color:"#32145E"},
 topNote:{fontSize:8,fontWeight:"800",letterSpacing:1.3,color:"#8B7A9F"},
 brandPanel:{height:194,overflow:"hidden",borderRadius:25,backgroundColor:"#29104E",padding:21,justifyContent:"space-between",borderWidth:1,borderColor:"#54327D",elevation:5},
 orbitOne:{position:"absolute",width:230,height:230,borderRadius:115,borderWidth:1,borderColor:"rgba(220,199,255,.17)",right:-75,top:-118},
 orbitTwo:{position:"absolute",width:160,height:160,borderRadius:80,borderWidth:1,borderColor:"rgba(220,199,255,.14)",right:-28,top:-82},
 brandTop:{flexDirection:"row",alignItems:"center",gap:10},
 brandMark:{width:36,height:36,borderRadius:12,backgroundColor:"#6B42A0",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#9D7BC7"},
 brandName:{fontSize:31,fontWeight:"900",letterSpacing:-1.8,color:"#FFFFFF"},
 brandLine:{fontSize:18,fontWeight:"700",letterSpacing:-.35,color:"#F5EEFF",maxWidth:260,marginTop:4},
 brandBottom:{flexDirection:"row",alignItems:"flex-end",justifyContent:"space-between",gap:8},
 brandPill:{flexDirection:"row",alignItems:"center",gap:6,borderRadius:30,paddingHorizontal:9,paddingVertical:7,backgroundColor:"rgba(255,255,255,.1)"},
 dot:{width:6,height:6,borderRadius:3,backgroundColor:"#C5A7FF"},
 brandPillText:{fontSize:7,fontWeight:"900",letterSpacing:1,color:"#E8DDFB"},
 brandCaption:{fontSize:9,color:"#C6B5DE",textAlign:"right",flex:1},
 headingBlock:{marginTop:28,marginBottom:19},
 eyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1.6,color:"#7545B2"},
 title:{fontSize:29,lineHeight:35,fontWeight:"900",letterSpacing:-1.1,color:"#24113F",marginTop:8},
 subtitle:{fontSize:12,lineHeight:19,color:"#716582",marginTop:7,maxWidth:370},
 googleButton:{height:54,borderRadius:15,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E7DFF0",flexDirection:"row",alignItems:"center",justifyContent:"center",gap:11,elevation:1},
 googleIcon:{width:25,height:25,borderRadius:8,backgroundColor:"#F7F5FA",alignItems:"center",justifyContent:"center"},
 googleG:{fontSize:17,fontWeight:"900",color:"#4285F4"},
 googleText:{fontSize:12,fontWeight:"800",color:"#2A1941",flex:1},
 dividerRow:{flexDirection:"row",alignItems:"center",gap:11,marginVertical:17},
 divider:{height:1,backgroundColor:"#E7DFEF",flex:1},
 dividerText:{fontSize:8,fontWeight:"900",letterSpacing:1.1,color:"#9588A5"},
 formCard:{padding:17,borderRadius:20,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#EAE2F1",gap:14,elevation:2},
 field:{gap:7},
 labelRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
 label:{fontSize:9,fontWeight:"900",letterSpacing:1,color:"#59466F"},
 forgot:{fontSize:10,fontWeight:"800",color:"#7040B1"},
 inputWrap:{height:51,borderRadius:13,borderWidth:1,borderColor:"#E7E0ED",backgroundColor:"#FCFBFE",paddingHorizontal:13,flexDirection:"row",alignItems:"center",gap:10},
 input:{flex:1,minWidth:0,height:"100%",fontSize:12,color:"#291943",paddingVertical:0},
 eye:{width:34,height:42,alignItems:"center",justifyContent:"center"},
 primary:{height:53,borderRadius:14,backgroundColor:"#5C25A6",flexDirection:"row",alignItems:"center",justifyContent:"center",gap:12,marginTop:2,elevation:3},
 primaryText:{fontSize:12,fontWeight:"900",letterSpacing:.2,color:"#FFFFFF"},
 disabled:{opacity:.6},
 pressed:{transform:[{scale:.99}],opacity:.9},
 messageError:{flexDirection:"row",alignItems:"flex-start",gap:8,padding:11,borderRadius:11,backgroundColor:"#FFF1F3",borderWidth:1,borderColor:"#F5D4DB"},
 errorText:{flex:1,fontSize:10,lineHeight:16,color:"#8E2441"},
 messageSuccess:{flexDirection:"row",alignItems:"flex-start",gap:8,padding:11,borderRadius:11,backgroundColor:"#EFFAF4",borderWidth:1,borderColor:"#D0EBDD"},
 successText:{flex:1,fontSize:10,lineHeight:16,color:"#246747"},
 switchRow:{flexDirection:"row",justifyContent:"center",alignItems:"center",gap:6,marginTop:21,minHeight:40},
 switchMuted:{fontSize:11,color:"#786B89"},
 switchAction:{fontSize:11,fontWeight:"900",color:"#6733A7"},
 footer:{alignItems:"center",marginTop:25,gap:5},
 footerStrong:{fontSize:10,fontWeight:"900",color:"#4B3764"},
 footerSmall:{fontSize:9,color:"#978AA6",textAlign:"center"}
});