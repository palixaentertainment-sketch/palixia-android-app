import {useState} from "react";
import {Alert,KeyboardAvoidingView,Linking,Platform,Pressable,StyleSheet,Text,TextInput,View} from "react-native";
import * as WebBrowser from "expo-web-browser";
import {supabase,supabaseConfigured} from "../lib/supabase";

WebBrowser.maybeCompleteAuthSession();

export default function SignIn(){
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [name,setName]=useState("");
  const [register,setRegister]=useState(false);
  const [busy,setBusy]=useState(false);

  async function submit(){
    if(!supabaseConfigured){Alert.alert("Setup needed","The app needs its Palixia Supabase public key before you can sign in.");return;}
    if(!email.trim()||password.length<6){Alert.alert("Check your details","Enter a valid email and a password of at least 6 characters.");return;}
    setBusy(true);
    const result=register
      ?await supabase.auth.signUp({email:email.trim(),password,options:{data:{name:name.trim()}}})
      :await supabase.auth.signInWithPassword({email:email.trim(),password});
    setBusy(false);
    if(result.error)Alert.alert("Authentication failed",result.error.message);
    else if(register&&!result.data.session)Alert.alert("Check your email","Confirm your email address, then sign in.");
  }

  async function signInWithGoogle(){
    if(!supabaseConfigured){Alert.alert("Setup needed","The app needs its Palixia Supabase public key before you can sign in.");return;}
    setBusy(true);
    try{
      const redirectTo=Linking.createURL("auth/callback");
      const {data,error}=await supabase.auth.signInWithOAuth({
        provider:"google",
        options:{redirectTo,skipBrowserRedirect:true}
      });
      if(error)throw error;
      if(!data.url)throw new Error("Supabase did not return a Google sign-in URL.");
      const result=await WebBrowser.openAuthSessionAsync(data.url,redirectTo);
      if(result.type==="success"){
        const callback=new URL(result.url);
        const code=callback.searchParams.get("code");
        if(!code)throw new Error("Google sign-in did not return an authorization code.");
        const {error:sessionError}=await supabase.auth.exchangeCodeForSession(code);
        if(sessionError)throw sessionError;
      }
    }catch(error){
      const message=error instanceof Error?error.message:"Please try again.";
      Alert.alert("Google sign-in failed",message);
    }finally{
      setBusy(false);
    }
  }

  return <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={s.screen}>
    <View style={s.wrap}>
      <Text style={s.logo}>palixia</Text>
      <Text style={s.tag}>READ · PUBLISH · CONNECT</Text>
      <Text style={s.title}>{register?"Create your account":"Welcome back"}</Text>
      <Text style={s.sub}>Your next favourite story is waiting.</Text>
      {register&&<TextInput value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor="#8F829E" style={s.input}/>}
      <TextInput value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor="#8F829E" autoCapitalize="none" keyboardType="email-address" style={s.input}/>
      <TextInput value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor="#8F829E" secureTextEntry style={s.input}/>
      <Pressable disabled={busy} onPress={submit} style={[s.primary,busy&&s.disabled]}>
        <Text style={s.primaryText}>{busy?"Please wait…":register?"Create account":"Sign in"}</Text>
      </Pressable>
      <View style={s.separator}><View style={s.line}/><Text style={s.or}>OR</Text><View style={s.line}/></View>
      <Pressable disabled={busy} onPress={signInWithGoogle} style={[s.google,busy&&s.disabled]}>
        <Text style={s.googleG}>G</Text><Text style={s.googleText}>Continue with Google</Text>
      </Pressable>
      <Pressable onPress={()=>setRegister(!register)} disabled={busy}>
        <Text style={s.switch}>{register?"Already have an account? Sign in":"New to Palixia? Create an account"}</Text>
      </Pressable>
    </View>
  </KeyboardAvoidingView>;
}

const s=StyleSheet.create({
  screen:{flex:1,backgroundColor:"#10091B",justifyContent:"center",padding:24},
  wrap:{width:"100%",maxWidth:440,alignSelf:"center"},
  logo:{color:"#D4B6FF",fontSize:44,fontWeight:"900",letterSpacing:-2},
  tag:{color:"#A99BB9",fontSize:10,letterSpacing:2,marginTop:4,marginBottom:42},
  title:{color:"#FFF",fontSize:28,fontWeight:"800"},
  sub:{color:"#B8AFC4",fontSize:15,marginTop:8,marginBottom:26},
  input:{backgroundColor:"#211532",borderWidth:1,borderColor:"#49365F",borderRadius:13,padding:16,color:"#FFF",fontSize:15,marginBottom:13},
  primary:{backgroundColor:"#A978F0",padding:16,borderRadius:13,alignItems:"center",marginTop:8},
  primaryText:{color:"#190D28",fontWeight:"800",fontSize:15},
  disabled:{opacity:0.55},
  separator:{flexDirection:"row",alignItems:"center",gap:12,marginVertical:20},
  line:{height:1,backgroundColor:"#49365F",flex:1},
  or:{color:"#8F829E",fontSize:11,fontWeight:"700"},
  google:{backgroundColor:"#FFF",padding:15,borderRadius:13,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:10,minHeight:52},
  googleG:{color:"#4285F4",fontSize:20,fontWeight:"900"},
  googleText:{color:"#241B2D",fontSize:15,fontWeight:"700"},
  switch:{color:"#D4B6FF",textAlign:"center",marginTop:22,fontWeight:"600"}
});
