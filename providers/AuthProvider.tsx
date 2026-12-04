import React,{createContext,useContext,useEffect,useState} from "react";
import type {Session} from "@supabase/supabase-js";
import {supabase} from "../lib/supabase";
type Value={session:Session|null;loading:boolean};
const C=createContext<Value>({session:null,loading:true});
export function AuthProvider({children}:React.PropsWithChildren){const [session,setSession]=useState<Session|null>(null);const [loading,setLoading]=useState(true);useEffect(()=>{supabase.auth.getSession().then(({data})=>{setSession(data.session);setLoading(false);});const {data}=supabase.auth.onAuthStateChange((_e,s)=>{setSession(s);setLoading(false);});return()=>data.subscription.unsubscribe();},[]);return <C.Provider value={{session,loading}}>{children}</C.Provider>;}
export const useAuth=()=>useContext(C);