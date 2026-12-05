import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {ActivityIndicator,BackHandler,Linking,Platform,StatusBar,StyleSheet,Text,View} from "react-native";
import {useFocusEffect} from "expo-router";
import {WebView} from "react-native-webview";
import * as WebBrowser from "expo-web-browser";
import * as ExpoLinking from "expo-linking";
import {supabase} from "../../lib/supabase";
import type {Session} from "@supabase/supabase-js";

WebBrowser.maybeCompleteAuthSession();

const SITE_URL="https://palixia.com";
const AUTH_STORAGE_KEY="sb-anuwewysvhxfsjksqexn-auth-token";

export default function Home(){
 const webRef=useRef<WebView>(null);
 const [session,setSession]=useState<Session|null>(null);
 const [sessionReady,setSessionReady]=useState(false);
 const [webReady,setWebReady]=useState(false);
 const [canGoBack,setCanGoBack]=useState(false);
 const [authBusy,setAuthBusy]=useState(false);
 const lastInjected=useRef<string|null>(null);
 const authStarted=useRef(false);

 useEffect(()=>{
  let alive=true;
  void supabase.auth.getSession().then(({data})=>{
   if(alive){setSession(data.session);setSessionReady(true);}
  });
  const {data}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next));
  return()=>{alive=false;data.subscription.unsubscribe();};
 },[]);

 const sessionJson=useMemo(()=>session?JSON.stringify(session):"",[session]);
 const bootstrapScript=useMemo(()=>{
  const value=sessionJson;
  return `try{if(${JSON.stringify(value)}){localStorage.setItem(${JSON.stringify(AUTH_STORAGE_KEY)},${JSON.stringify(value)});}}catch(e){} true;`;
 },[sessionJson]);

 useEffect(()=>{
  if(!webReady)return;
  if(lastInjected.current===sessionJson)return;
  lastInjected.current=sessionJson;
  const script=sessionJson
   ?`localStorage.setItem(${JSON.stringify(AUTH_STORAGE_KEY)},${JSON.stringify(sessionJson)});window.location.reload();true;`
   :`localStorage.removeItem(${JSON.stringify(AUTH_STORAGE_KEY)});window.location.reload();true;`;
  webRef.current?.injectJavaScript(script);
 },[sessionJson,webReady]);

 const startGoogleAuth=useCallback(async()=>{
  if(authStarted.current||authBusy)return;
  authStarted.current=true;setAuthBusy(true);
  try{
   const redirectTo=ExpoLinking.createURL("auth/callback");
   const {data,error}=await supabase.auth.signInWithOAuth({
    provider:"google",
    options:{redirectTo,skipBrowserRedirect:true,queryParams:{prompt:"select_account"}}
   });
   if(error)throw error;
   if(!data.url)throw new Error("Google sign-in is unavailable right now.");
   const result=await WebBrowser.openAuthSessionAsync(data.url,redirectTo);
   if(result.type==="success"){
    const callback=new URL(result.url);
    const code=callback.searchParams.get("code");
    if(code){
     const {error:exchangeError}=await supabase.auth.exchangeCodeForSession(code);
     if(exchangeError)throw exchangeError;
    }else{
     const hash=new URLSearchParams(result.url.split("#")[1]||"");
     const access_token=hash.get("access_token");
     const refresh_token=hash.get("refresh_token");
     if(!access_token||!refresh_token)throw new Error("Google did not return a sign-in session.");
     const {error:sessionError}=await supabase.auth.setSession({access_token,refresh_token});
     if(sessionError)throw sessionError;
    }
   }
  }catch(error){
   console.warn("[Palixia app] Google sign-in:",error);
  }finally{
   authStarted.current=false;setAuthBusy(false);
  }
 },[authBusy]);

 const onShouldStart=useCallback((request:{url:string})=>{
  const url=request.url||"";
  if(url.startsWith("https://accounts.google.com/")||url.startsWith("https://oauth.googleusercontent.com/")){
   void startGoogleAuth();
   return false;
  }
  if(url.startsWith("mailto:")||url.startsWith("tel:")){
   void Linking.openURL(url).catch(()=>{});
   return false;
  }
  if(url.startsWith("https://anuwewysvhxfsjksqexn.supabase.co/auth/v1/authorize")||url.startsWith("https://checkout.paystack.com/")||url.startsWith("https://paystack.com/")||url.startsWith("https://standard.paystack.co/")||url.startsWith("https://palixia.com/")||url==="https://palixia.com"||url.startsWith("http://localhost")){
   return true;
  }
  if(url.startsWith("https://www.palixia.com/")){
   return true;
  }
  if(url.startsWith("https://")){
   void WebBrowser.openBrowserAsync(url).catch(()=>{});
   return false;
  }
  return true;
 },[startGoogleAuth]);

 const onMessage=useCallback(async(event:{nativeEvent:{data:string}})=>{
  try{
   const message=JSON.parse(event.nativeEvent.data);
   if(message?.type!=="PALIXIA_SESSION")return;
   const next=message.value as Session|null;
   const {data}=await supabase.auth.getSession();
   if(!next){
    if(data.session)await supabase.auth.signOut();
    return;
   }
   if(data.session?.access_token===next.access_token&&data.session?.refresh_token===next.refresh_token)return;
   if(typeof next.access_token==="string"&&typeof next.refresh_token==="string"){
    await supabase.auth.setSession({access_token:next.access_token,refresh_token:next.refresh_token});
   }
  }catch(error){console.warn("[Palixia app] Session bridge:",error);}
 },[]);

 const syncScript=`(function(){var key=${JSON.stringify(AUTH_STORAGE_KEY)};var last=null;function sync(){try{var raw=localStorage.getItem(key);if(raw!==last){last=raw;window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify({type:"PALIXIA_SESSION",value:raw?JSON.parse(raw):null}));}}catch(e){}}sync();setInterval(sync,1200);})();true;`;

 useFocusEffect(useCallback(()=>{
  if(Platform.OS!=="android")return;
  const sub=BackHandler.addEventListener("hardwareBackPress",()=>{
   if(canGoBack){webRef.current?.goBack();return true;}
   return false;
  });
  return()=>sub.remove();
 },[canGoBack]));

 if(!sessionReady)return <View style={s.loading}><ActivityIndicator color="#6D28D9" size="large"/><Text style={s.loadingText}>Opening Palixia…</Text></View>;

 return <View style={s.screen}>
  <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF"/>
  <WebView
   ref={webRef}
   source={{uri:SITE_URL}}
   style={s.web}
   originWhitelist={["https://*","http://localhost/*"]}
   javaScriptEnabled
   domStorageEnabled
   sharedCookiesEnabled
   thirdPartyCookiesEnabled
   allowsBackForwardNavigationGestures
   setSupportMultipleWindows={false}
   pullToRefreshEnabled
   startInLoadingState
   renderLoading={()=> <View style={s.loading}><ActivityIndicator color="#6D28D9" size="large"/><Text style={s.loadingText}>Loading your stories…</Text></View>}
   injectedJavaScriptBeforeContentLoaded={bootstrapScript}
   injectedJavaScript={syncScript}
   onMessage={onMessage}
   onNavigationStateChange={state=>setCanGoBack(state.canGoBack)}
   onShouldStartLoadWithRequest={onShouldStart}
   onLoadEnd={()=>{
    setWebReady(true);
    lastInjected.current=sessionJson;
    webRef.current?.injectJavaScript(syncScript);
   }}
   onError={event=>console.warn("[Palixia app] Website load error:",event.nativeEvent.description)}
   onHttpError={event=>console.warn("[Palixia app] Website HTTP error:",event.nativeEvent.statusCode)}
  />
  {authBusy&&<View pointerEvents="none" style={s.authNotice}><ActivityIndicator color="#FFFFFF" size="small"/><Text style={s.authNoticeText}>Connecting to Google…</Text></View>}
 </View>;
}

const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#FFFFFF"},
 web:{flex:1,backgroundColor:"#FFFFFF"},
 loading:{flex:1,backgroundColor:"#FFFFFF",alignItems:"center",justifyContent:"center",gap:12},
 loadingText:{color:"#4A3765",fontSize:13,fontWeight:"600"},
 authNotice:{position:"absolute",top:12,alignSelf:"center",flexDirection:"row",alignItems:"center",gap:9,backgroundColor:"#24113F",paddingHorizontal:16,paddingVertical:11,borderRadius:24},
 authNoticeText:{color:"#FFFFFF",fontSize:12,fontWeight:"600"}
});
