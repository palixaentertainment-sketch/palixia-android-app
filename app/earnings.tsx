import {useCallback,useEffect,useState} from "react";
import {ActivityIndicator,Alert,Pressable,RefreshControl,ScrollView,StyleSheet,Text,View} from "react-native";
import {useRouter} from "expo-router";
import {supabase} from "../lib/supabase";
import {useAuth} from "../providers/AuthProvider";

type Entry={id:string;entry_type:string;status:string;amount_kobo:number;currency:string;description:string|null;created_at:string;reference:string|null};
type Request={id:string;amount_kobo:number;currency:string;status:string;requested_at:string;reviewed_at:string|null;paid_at:string|null;admin_note:string|null};
const P="#6D28D9";
const money=(kobo:number)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:2}).format(Number(kobo||0)/100);
const statusLabel=(value:string)=>value.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase());

export default function AuthorEarnings(){
 const router=useRouter();const {session}=useAuth();
 const [entries,setEntries]=useState<Entry[]>([]);const [requests,setRequests]=useState<Request[]>([]);
 const [loading,setLoading]=useState(true);const [refreshing,setRefreshing]=useState(false);const [role,setRole]=useState<string|null>(null);
 const [agreement,setAgreement]=useState(false);const [agreementLoading,setAgreementLoading]=useState(true);const [accepting,setAccepting]=useState(false);const [confirmed,setConfirmed]=useState(false);
 const [error,setError]=useState("");
 const load=useCallback(async()=>{
  if(!session?.user.id){setLoading(false);setAgreementLoading(false);setRefreshing(false);return;}
  setLoading(true);setError("");
  const [profile,ledger,withdrawals,terms]=await Promise.all([
   supabase.from("profiles").select("role,status").eq("id",session.user.id).maybeSingle(),
   supabase.from("author_wallet_ledger").select("id,entry_type,status,amount_kobo,currency,description,created_at,reference").eq("author_id",session.user.id).order("created_at",{ascending:false}).limit(100),
   supabase.from("author_withdrawal_requests").select("id,amount_kobo,currency,status,requested_at,reviewed_at,paid_at,admin_note").eq("author_id",session.user.id).order("requested_at",{ascending:false}).limit(30),
   supabase.from("author_earnings_agreements").select("id").eq("author_id",session.user.id).eq("agreement_version","sparks-v3-monthly-payouts").maybeSingle()
  ]);
  setRole(profile.data?.role||null);
  if(profile.error||ledger.error||withdrawals.error){setError(profile.error?.message||ledger.error?.message||withdrawals.error?.message||"Could not load your earnings.");}
  setEntries((ledger.data||[]) as Entry[]);setRequests((withdrawals.data||[]) as Request[]);
  if(terms.error){setError(current=>current||"Your agreement status could not be checked.");}
  setAgreement(Boolean(terms.data));setAgreementLoading(false);setLoading(false);setRefreshing(false);
 },[session?.user.id]);
 useEffect(()=>{void load();},[load]);
 async function acceptTerms(){
  if(!session?.user.id||!confirmed)return;setAccepting(true);
  const {error}=await supabase.from("author_earnings_agreements").insert({author_id:session.user.id,agreement_version:"sparks-v3-monthly-payouts"});
  setAccepting(false);
  if(error&&error.code!=="23505"){Alert.alert("Could not save acceptance",error.message);return;}
  setAgreement(true);setConfirmed(false);
 }
 const sum=(type:string,status:string)=>entries.filter(e=>e.entry_type===type&&e.status===status).reduce((n,e)=>n+Number(e.amount_kobo||0),0);
 const pending=sum("tip_credit","pending");
 const available=Math.max(0,sum("tip_credit","available")-sum("payout","paid")-requests.filter(r=>["requested","under_review","approved"].includes(r.status)).reduce((n,r)=>n+Number(r.amount_kobo||0),0));
 const paid=sum("payout","paid");
 if(!session)return <View style={s.center}><Text style={s.title}>Author earnings</Text><Text style={s.note}>Sign in to view your earnings and payout history.</Text><Pressable style={s.primary} onPress={()=>router.push("/sign-in")}><Text style={s.primaryText}>Sign in</Text></Pressable></View>;
 return <ScrollView style={s.screen} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} tintColor={P} onRefresh={()=>{setRefreshing(true);void load();}}/>}>
  <Pressable onPress={()=>router.back()}><Text style={s.back}>‹ Back</Text></Pressable>
  <Text style={s.kicker}>PALIXIA · AUTHOR SPACE</Text><Text style={s.title}>Your earnings</Text><Text style={s.note}>See the support your stories receive and track your payout records.</Text>
  {loading?<ActivityIndicator color={P} style={{marginTop:30}}/>:role!=="author"&&role!=="admin"?<View style={s.card}><Text style={s.cardTitle}>Author access required</Text><Text style={s.note}>Your account needs active author access to view an author earnings wallet.</Text><Pressable style={s.primary} onPress={()=>router.push("/writing")}><Text style={s.primaryText}>Open My Writing</Text></Pressable></View>:<>
   <View style={s.balance}><Text style={s.balanceLabel}>AVAILABLE EARNINGS</Text><Text style={s.balanceValue}>{money(available)}</Text><Text style={s.balanceFoot}>Eligible balance after paid and reserved withdrawals</Text></View>
   <View style={s.metrics}><View style={s.metric}><Text style={s.metricLabel}>PENDING</Text><Text style={s.metricValue}>{money(pending)}</Text></View><View style={s.metric}><Text style={s.metricLabel}>AVAILABLE</Text><Text style={s.metricValue}>{money(available)}</Text></View><View style={s.metric}><Text style={s.metricLabel}>PAID OUT</Text><Text style={s.metricValue}>{money(paid)}</Text></View></View>
   <View style={s.info}><Text style={s.cardTitle}>How Sparks earnings work</Text><Text style={s.note}>Authors receive 90% of eligible Sparks support. Palixia retains 10%. Pending earnings are not yet withdrawable. Payouts are reviewed and processed manually.</Text></View>
   {!agreementLoading&&!agreement&&<View style={s.card}><Text style={s.cardTitle}>Sparks author agreement</Text><Text style={s.note}>By accepting, you agree that:</Text>
    {["You receive 90% of eligible Sparks support; Palixia retains 10%.","Author earnings are recorded in your wallet and may remain pending until released.","Payout requests have a minimum of ₦1,000 and require a verified bank account in your name.","Payouts are reviewed and sent manually; submitting a request does not initiate an automatic transfer."].map((t,i)=><Text key={i} style={s.bullet}>• {t}</Text>)}
    <Pressable style={s.checkRow} onPress={()=>setConfirmed(v=>!v)}><View style={[s.check,confirmed&&s.checkOn]}>{confirmed?<Text style={{color:"#FFFFFF",fontWeight:"900"}}>✓</Text>:null}</View><Text style={s.note}>I have read and agree to the Sparks earnings and payout terms.</Text></Pressable>
    <Pressable disabled={!confirmed||accepting} style={[s.primary,(!confirmed||accepting)&&s.disabled]} onPress={()=>void acceptTerms()}><Text style={s.primaryText}>{accepting?"Saving…":"Accept Sparks terms"}</Text></Pressable>
   </View>}
   {agreement&&<Text style={s.accepted}>✓ Sparks author agreement accepted · 90% author share</Text>}
   <View style={s.card}><View style={s.sectionHead}><Text style={s.cardTitle}>Earnings activity</Text><Pressable onPress={()=>void load()}><Text style={s.link}>Refresh</Text></Pressable></View>
    {entries.length===0?<Text style={s.note}>No earnings yet. When readers send Sparks to your stories, your activity will appear here.</Text>:entries.map(item=><View key={item.id} style={s.activity}><View style={{flex:1}}><Text style={s.activityTitle}>{item.description||"Wallet activity"}</Text><Text style={s.activityMeta}>{new Date(item.created_at).toLocaleString()} · {statusLabel(item.status)}</Text></View><Text style={s.amount}>{money(item.amount_kobo)}</Text></View>)}
   </View>
   <View style={s.card}><Text style={s.cardTitle}>Withdrawal history</Text>
    {requests.length===0?<Text style={s.note}>You have no withdrawal requests yet.</Text>:requests.map(item=><View key={item.id} style={s.activity}><View style={{flex:1}}><Text style={s.activityTitle}>{money(item.amount_kobo)}</Text><Text style={s.activityMeta}>{new Date(item.requested_at).toLocaleDateString()} · {statusLabel(item.status)}</Text>{!!item.admin_note&&<Text style={s.activityMeta}>{item.admin_note}</Text>}</View><Text style={s.pill}>{statusLabel(item.status)}</Text></View>)}
    <View style={s.notice}><Text style={s.noticeTitle}>Withdrawals are not enabled in the app yet</Text><Text style={s.note}>You can view your earnings and request history here. The withdrawal request service is currently disabled, so this app will not submit a request or imply that a transfer has started.</Text></View>
   </View>
  </>}
  {!!error&&<Text style={s.error}>Some wallet information could not be loaded: {error}</Text>}
 </ScrollView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#F7F4FC"},content:{padding:18,paddingTop:20,paddingBottom:48},center:{flex:1,justifyContent:"center",padding:24,backgroundColor:"#F7F4FC"},
 back:{fontSize:13,fontWeight:"800",color:P,marginBottom:18},kicker:{fontSize:9,fontWeight:"900",letterSpacing:1.3,color:P},title:{fontSize:29,fontWeight:"900",letterSpacing:-.7,color:"#24113F",marginTop:8},note:{fontSize:12,lineHeight:19,color:"#746987",marginTop:6},
 balance:{marginTop:22,padding:20,borderRadius:12,backgroundColor:"#35106F"},balanceLabel:{fontSize:9,fontWeight:"900",letterSpacing:1.2,color:"#D8C8FA"},balanceValue:{fontSize:34,fontWeight:"900",color:"#FFFFFF",marginTop:12},balanceFoot:{fontSize:10,color:"#E6DDF7",marginTop:8},
 metrics:{flexDirection:"row",gap:7,marginTop:12},metric:{flex:1,minWidth:0,padding:11,borderRadius:16,backgroundColor:"#F0E9FA"},metricLabel:{fontSize:8,fontWeight:"900",letterSpacing:.6,color:"#746987"},metricValue:{fontSize:13,fontWeight:"900",color:"#2E1065",marginTop:7},
 info:{padding:16,borderRadius:9,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E9E1F1",marginTop:16},card:{padding:16,borderRadius:9,borderWidth:1,borderColor:"#E9E1F1",backgroundColor:"#F7F4FC",marginTop:14},cardTitle:{fontSize:16,fontWeight:"900",color:"#24113F"},bullet:{fontSize:11,lineHeight:18,color:"#746987",marginTop:8},checkRow:{flexDirection:"row",alignItems:"center",gap:10,marginTop:15},check:{width:21,height:21,borderWidth:1,borderColor:"#BBA7E5",borderRadius:5,alignItems:"center",justifyContent:"center"},checkOn:{backgroundColor:P,borderColor:P},primary:{backgroundColor:P,padding:13,borderRadius:14,alignItems:"center",marginTop:15},primaryText:{fontSize:12,fontWeight:"900",color:"#FFFFFF"},disabled:{opacity:.45},accepted:{fontSize:11,fontWeight:"700",color:"#176B46",marginTop:14},
 sectionHead:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},link:{fontSize:11,fontWeight:"900",color:P},activity:{flexDirection:"row",alignItems:"center",gap:10,paddingVertical:12,borderBottomWidth:1,borderBottomColor:"#EEE8F8"},activityTitle:{fontSize:11,fontWeight:"800",color:"#24113F"},activityMeta:{fontSize:9,color:"#746987",marginTop:4},amount:{fontSize:11,fontWeight:"900",color:"#2E1065"},pill:{fontSize:8,fontWeight:"900",color:P,backgroundColor:"#F0E9FA",padding:7,borderRadius:12},notice:{marginTop:14,padding:13,borderRadius:16,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E9E1F1"},noticeTitle:{fontSize:12,fontWeight:"900",color:"#2E1065"},error:{fontSize:11,color:"#B42318",marginTop:12}
});