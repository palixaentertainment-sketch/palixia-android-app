import React,{createContext,useContext,useEffect,useState} from "react";
import type {Session} from "@supabase/supabase-js";
import * as Notifications from "expo-notifications";
import {supabase} from "../lib/supabase";
import {registerForPushNotifications,saveExpoPushToken} from "../lib/pushNotifications";
type Value={session:Session|null;loading:boolean};
const C=createContext<Value>({session:null,loading:true});
export function AuthProvider({children}:React.PropsWithChildren){
 const [session,setSession]=useState<Session|null>(null);
 const [loading,setLoading]=useState(true);
 useEffect(()=>{
  let alive=true;
  supabase.auth.getSession().then(({data})=>{if(alive){setSession(data.session);setLoading(false);}});
  const {data}=supabase.auth.onAuthStateChange((_e,s)=>{setSession(s);setLoading(false);});
  return()=>{alive=false;data.subscription.unsubscribe();};
 },[]);
 useEffect(()=>{
  const userId=session?.user.id;
  if(!userId)return;
  void registerForPushNotifications(userId).catch(()=>{});
  const tokenListener=Notifications.addPushTokenListener(({data})=>{
   void saveExpoPushToken(userId,data).catch(()=>{});
  });
  return()=>tokenListener.remove();
 },[session?.user.id]);
 return <C.Provider value={{session,loading}}>{children}</C.Provider>;
}
export const useAuth=()=>useContext(C);
