import {useEffect} from "react";
import {Stack,router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import * as Notifications from "expo-notifications";
import {AuthProvider} from "../providers/AuthProvider";

function PushNavigation(){
 useEffect(()=>{
  const open=(notification:Notifications.Notification)=>{
   const data=notification.request.content.data as {link_url?:unknown;url?:unknown};
   const raw=typeof data?.link_url==="string"?data.link_url:typeof data?.url==="string"?data.url:null;
   if(!raw)return;
   let path=raw;
   if(path.startsWith("https://")||path.startsWith("http://")){
    try{
     const parsed=new URL(path);
     if(!["palixia.com","www.palixia.com"].includes(parsed.hostname.toLowerCase()))return;
     path=parsed.pathname+parsed.search;
    }catch{return;}
   }
   if(!path.startsWith("/")||path.startsWith("//"))return;
   router.push(path as never);
  };
  void Notifications.getLastNotificationResponseAsync().then(response=>{
   if(response?.notification)open(response.notification);
  }).catch(()=>{});
  const subscription=Notifications.addNotificationResponseReceivedListener(response=>open(response.notification));
  return()=>subscription.remove();
 },[]);
 return null;
}

export default function RootLayout(){
 return <AuthProvider><PushNavigation/><StatusBar style="dark"/><Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:"#FFFFFF"}}}/></AuthProvider>;
}
