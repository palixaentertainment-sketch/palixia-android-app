import {useCallback,useEffect,useMemo,useState} from "react";
import {ActivityIndicator,Alert,FlatList,Pressable,RefreshControl,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {useRouter} from "expo-router";
import {supabase} from "../../lib/supabase";
import {useAuth} from "../../providers/AuthProvider";

type Profile={name?:string|null;username?:string|null;avatar_url?:string|null};
type Comment={id:string;post_id:string;user_id:string;parent_id:string|null;body:string;created_at:string;profiles?:Profile|null};
type Post={id:string;user_id:string;body:string;topic:string|null;category:string;created_at:string;pinned_at?:string|null;profiles?:Profile|null;community_likes?:{user_id:string}[];community_comments?:{id:string}[];liked?:boolean;likeCount?:number;commentCount?:number};
const CATEGORIES=[["all","All"],["reading-room","Reading Room"],["writers-corner","Writers’ Corner"],["share-your-work","Share Your Work"],["comics-art","Comics & Art"],["general","General Lounge"]] as const;
const POST_CATEGORIES=CATEGORIES.filter(([id])=>id!=="all");
function ago(value:string){const mins=Math.max(1,Math.floor((Date.now()-new Date(value).getTime())/60000));if(mins<60)return mins+"m ago";const h=Math.floor(mins/60);if(h<24)return h+"h ago";return Math.floor(h/24)+"d ago";}
export default function Community(){
 const router=useRouter();const {session}=useAuth();const user=session?.user;
 const [posts,setPosts]=useState<Post[]>([]);const [loading,setLoading]=useState(true);const [refreshing,setRefreshing]=useState(false);
 const [category,setCategory]=useState("all");const [composer,setComposer]=useState(false);const [postCategory,setPostCategory]=useState("general");const [topic,setTopic]=useState("");const [body,setBody]=useState("");const [posting,setPosting]=useState(false);
 const [openComments,setOpenComments]=useState<Record<string,boolean>>({});const [comments,setComments]=useState<Record<string,Comment[]>>({});const [drafts,setDrafts]=useState<Record<string,string>>({});const [sending,setSending]=useState<Record<string,boolean>>({});
 const [editing,setEditing]=useState<string|null>(null);const [editBody,setEditBody]=useState("");
 const loadPosts=useCallback(async()=>{
  const {data,error}=await supabase.from("community_posts").select("id,user_id,body,topic,category,created_at,pinned_at,profiles!community_posts_user_id_fkey(name,username,avatar_url),community_likes(user_id),community_comments(id)").eq("status","visible").order("created_at",{ascending:false}).limit(60);
  if(error){Alert.alert("Community unavailable",error.message);setPosts([]);}else setPosts((data||[]).map((p:any)=>({...p,liked:Boolean(user&&(p.community_likes||[]).some((l:any)=>l.user_id===user.id)),likeCount:(p.community_likes||[]).length,commentCount:(p.community_comments||[]).length})));
  setLoading(false);setRefreshing(false);
 },[user?.id]);
 useEffect(()=>{loadPosts();},[loadPosts]);
 const visiblePosts=useMemo(()=>posts.filter(p=>category==="all"||p.category===category),[posts,category]);
 async function createPost(){
  if(!user){router.push("/sign-in");return;}if(!body.trim()){Alert.alert("Add a message","Write something before publishing.");return;}
  setPosting(true);const {error}=await supabase.from("community_posts").insert({user_id:user.id,category:postCategory,topic:topic.trim()||null,body:body.trim()});
  setPosting(false);if(error){Alert.alert("Could not publish",error.message);return;}setBody("");setTopic("");setPostCategory("general");setComposer(false);await loadPosts();
 }
 async function toggleLike(post:Post){
  if(!user){router.push("/sign-in");return;}
  const result=post.liked?await supabase.from("community_likes").delete().eq("post_id",post.id).eq("user_id",user.id):await supabase.from("community_likes").insert({post_id:post.id,user_id:user.id});
  if(result.error)Alert.alert("Could not update like",result.error.message);else await loadPosts();
 }
 async function loadComments(postId:string){
  setOpenComments(old=>({...old,[postId]:true}));
  const {data,error}=await supabase.from("community_comments").select("id,post_id,user_id,parent_id,body,created_at,profiles!community_comments_user_id_fkey(name,username)").eq("post_id",postId).eq("status","visible").order("created_at").limit(100);
  if(error){Alert.alert("Replies unavailable",error.message);return;}setComments(old=>({...old,[postId]:(data||[]) as Comment[]}));
 }
 async function sendComment(postId:string,parentId:string|null=null){
  if(!user){router.push("/sign-in");return;}const key=postId+":"+(parentId||"root");const message=(drafts[key]||"").trim();if(!message)return;
  setSending(old=>({...old,[key]:true}));
  const {error}=await supabase.from("community_comments").insert({post_id:postId,user_id:user.id,parent_id:parentId,body:message});
  setSending(old=>({...old,[key]:false}));if(error){Alert.alert("Could not send reply",error.message);return;}
  setDrafts(old=>({...old,[key]:""}));await loadComments(postId);await loadPosts();
 }
 async function saveEdit(post:Post){
  if(!editBody.trim())return;const {error}=await supabase.from("community_posts").update({body:editBody.trim(),updated_at:new Date().toISOString()}).eq("id",post.id).eq("user_id",user?.id);
  if(error)Alert.alert("Could not edit post",error.message);else{setEditing(null);await loadPosts();}
 }
 function deletePost(post:Post){Alert.alert("Delete post?","This cannot be undone.",[{text:"Cancel",style:"cancel"},{text:"Delete",style:"destructive",onPress:async()=>{const {error}=await supabase.from("community_posts").delete().eq("id",post.id).eq("user_id",user?.id);if(error)Alert.alert("Could not delete",error.message);else await loadPosts();}}]);}
 function renderPost({item}: {item:Post}){
  const author=item.profiles?.name||item.profiles?.username||"Palixia member";
  const roots=(comments[item.id]||[]).filter(c=>!c.parent_id);
  return <View style={s.card}>
   <View style={s.postHead}><View style={s.avatar}><Text style={s.avatarText}>{author[0]?.toUpperCase()||"P"}</Text></View><View style={{flex:1}}><Text style={s.author}>{author}</Text><Text style={s.time}>{ago(item.created_at)}</Text></View><Text style={s.topicTag}>{CATEGORIES.find(c=>c[0]===item.category)?.[1]||"Community"}</Text></View>
   {!!item.topic&&<Text style={s.postTopic}>{item.topic}</Text>}
   {editing===item.id?<><TextInput value={editBody} onChangeText={setEditBody} multiline style={s.input}/><View style={s.inline}><Pressable onPress={()=>saveEdit(item)} style={s.smallPrimary}><Text style={s.smallPrimaryText}>Save changes</Text></Pressable><Pressable onPress={()=>setEditing(null)}><Text style={s.link}>Cancel</Text></Pressable></View></>:<Text style={s.body}>{item.body}</Text>}
   <View style={s.actions}><Pressable onPress={()=>toggleLike(item)}><Text style={[s.action,item.liked&&s.liked]}>{item.liked?"♥":"♡"} {item.likeCount||0} Likes</Text></Pressable><Pressable onPress={()=>openComments[item.id]?setOpenComments(old=>({...old,[item.id]:false})):loadComments(item.id)}><Text style={s.action}>▤ {item.commentCount||0} Replies</Text></Pressable>{user?.id===item.user_id&&editing!==item.id&&<><Pressable onPress={()=>{setEditing(item.id);setEditBody(item.body);}}><Text style={s.action}>Edit</Text></Pressable><Pressable onPress={()=>deletePost(item)}><Text style={[s.action,s.danger]}>Delete</Text></Pressable></>}</View>
   {openComments[item.id]&&<View style={s.comments}>
    {roots.map(comment=><View key={comment.id} style={s.comment}><Text style={s.commentAuthor}>{comment.profiles?.name||comment.profiles?.username||"Reader"} · {ago(comment.created_at)}</Text><Text style={s.commentBody}>{comment.body}</Text>
      {(comments[item.id]||[]).filter(c=>c.parent_id===comment.id).map(reply=><View key={reply.id} style={s.reply}><Text style={s.commentAuthor}>{reply.profiles?.name||reply.profiles?.username||"Reader"}</Text><Text style={s.commentBody}>{reply.body}</Text></View>)}
      {user&&<View style={s.replyComposer}><TextInput value={drafts[item.id+":"+comment.id]||""} onChangeText={v=>setDrafts(old=>({...old,[item.id+":"+comment.id]:v}))} placeholder="Reply to this comment…" placeholderTextColor="#8A8099" style={s.replyInput}/><Pressable onPress={()=>sendComment(item.id,comment.id)} disabled={sending[item.id+":"+comment.id]}><Text style={s.link}>Reply</Text></Pressable></View>}
    </View>)}
    {roots.length===0&&<Text style={s.emptyReply}>No replies yet. Start the conversation.</Text>}
    {user?<View style={s.replyComposer}><TextInput value={drafts[item.id+":root"]||""} onChangeText={v=>setDrafts(old=>({...old,[item.id+":root"]:v}))} placeholder="Write a comment…" placeholderTextColor="#8A8099" style={s.replyInput}/><Pressable onPress={()=>sendComment(item.id)} disabled={sending[item.id+":root"]}><Text style={s.link}>{sending[item.id+":root"]?"Sending…":"Send"}</Text></Pressable></View>:<Pressable onPress={()=>router.push("/sign-in")}><Text style={s.link}>Log in to join the conversation</Text></Pressable>}
   </View>}
  </View>;
 }
 return <View style={s.screen}>
  <FlatList data={visiblePosts} keyExtractor={p=>p.id} renderItem={renderPost} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={refreshing} tintColor="#6D28D9" onRefresh={()=>{setRefreshing(true);loadPosts();}}/>}
   ListHeaderComponent={<View style={s.header}><Text style={s.kicker}>READ · PUBLISH · CONNECT</Text><Text style={s.title}>The Palixia Community</Text><Text style={s.sub}>Meet readers and writers, share ideas and talk about the stories you love.</Text><Pressable onPress={()=>user?setComposer(v=>!v):router.push("/sign-in")} style={s.composeButton}><Text style={s.composeText}>{composer?"Close composer":"+ Start a conversation"}</Text></Pressable>
    {composer&&<View style={s.composeCard}><Text style={s.composeHeading}>Your voice belongs here.</Text><TextInput value={topic} onChangeText={setTopic} maxLength={100} placeholder="Add a topic or title (optional)" placeholderTextColor="#8A8099" style={s.input}/><TextInput value={body} onChangeText={setBody} maxLength={2000} multiline textAlignVertical="top" placeholder="What are you reading, writing, or thinking about?" placeholderTextColor="#8A8099" style={[s.input,s.bodyInput]}/><Text style={s.counter}>{body.length}/2000</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.categoryChoices}>{POST_CATEGORIES.map(([id,label])=><Pressable key={id} onPress={()=>setPostCategory(id)} style={[s.choice,postCategory===id&&s.choiceActive]}><Text style={[s.choiceText,postCategory===id&&s.choiceTextActive]}>{label}</Text></Pressable>)}</ScrollView><Pressable disabled={posting} onPress={createPost} style={[s.publish,posting&&{opacity:.6}]}><Text style={s.publishText}>{posting?"Publishing…":"Publish post"}</Text></Pressable></View>}
    <View style={s.feedHeading}><Text style={s.feedTitle}>Community conversations</Text><Text style={s.feedSub}>{visiblePosts.length} posts</Text></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>{CATEGORIES.map(([id,label])=><Pressable key={id} onPress={()=>setCategory(id)} style={[s.filter,category===id&&s.filterActive]}><Text style={[s.filterText,category===id&&s.filterTextActive]}>{label}</Text></Pressable>)}</ScrollView>
   </View>}
   ListEmptyComponent={loading?<ActivityIndicator color="#6D28D9" style={{marginTop:30}}/>:<View style={s.empty}><Text style={s.emptyTitle}>The conversation starts here.</Text><Text style={s.sub}>No posts in this space yet.</Text></View>}
  />
 </View>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:"#F7F4FC"},content:{paddingHorizontal:15,paddingBottom:108},header:{paddingTop:23,paddingBottom:16},kicker:{fontSize:9,fontWeight:"800",letterSpacing:1.5,color:"#6D28D9"},title:{fontSize:30,lineHeight:36,fontWeight:"900",letterSpacing:-.9,color:"#24113F",marginTop:10},sub:{fontSize:13,lineHeight:20,color:"#746987",marginTop:7},composeButton:{backgroundColor:"#5B21B6",padding:14,borderRadius:14,alignItems:"center",marginTop:17},composeText:{color:"#FFFFFF",fontWeight:"800",fontSize:13},composeCard:{marginTop:13,padding:17,borderWidth:1,borderColor:"#E9E1F1",borderRadius:20,backgroundColor:"#FFFFFF",gap:11,elevation:2},composeHeading:{fontSize:16,fontWeight:"800",color:"#24113F"},input:{borderWidth:1,borderColor:"#E9E1F1",backgroundColor:"#F7F4FC",borderRadius:13,padding:11,color:"#24113F",fontSize:13},bodyInput:{minHeight:105,textAlignVertical:"top"},counter:{fontSize:9,color:"#746987",textAlign:"right",marginTop:-7},categoryChoices:{gap:7},choice:{paddingHorizontal:10,paddingVertical:8,borderRadius:20,borderWidth:1,borderColor:"#E9E1F1"},choiceActive:{backgroundColor:"#F0E9FA",borderColor:"#6D28D9"},choiceText:{fontSize:10,color:"#746987",fontWeight:"600"},choiceTextActive:{color:"#6D28D9"},publish:{backgroundColor:"#35106F",padding:12,borderRadius:13,alignItems:"center"},publishText:{color:"#FFFFFF",fontSize:12,fontWeight:"800"},feedHeading:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginTop:21,marginBottom:10},feedTitle:{fontSize:18,fontWeight:"800",color:"#24113F"},feedSub:{fontSize:10,color:"#746987"},filters:{gap:7,paddingBottom:4},filter:{paddingHorizontal:11,paddingVertical:8,borderWidth:1,borderColor:"#E9E1F1",borderRadius:20,backgroundColor:"#FFFFFF"},filterActive:{backgroundColor:"#5B21B6",borderColor:"#6D28D9"},filterText:{fontSize:10,color:"#746987",fontWeight:"600"},filterTextActive:{color:"#FFFFFF"},card:{borderWidth:1,borderColor:"#E9E1F1",borderRadius:21,padding:16,marginBottom:13,backgroundColor:"#FFFFFF",elevation:2,shadowColor:"#35106F",shadowOpacity:.045,shadowRadius:8,shadowOffset:{width:0,height:3}},postHead:{flexDirection:"row",alignItems:"center",gap:9},avatar:{width:35,height:35,borderRadius:20,backgroundColor:"#F0E9FA",alignItems:"center",justifyContent:"center"},avatarText:{color:"#6D28D9",fontSize:13,fontWeight:"800"},author:{fontSize:12,fontWeight:"700",color:"#24113F"},time:{fontSize:9,color:"#746987",marginTop:2},topicTag:{fontSize:8,fontWeight:"800",color:"#6D28D9",backgroundColor:"#F0E9FA",paddingHorizontal:7,paddingVertical:5,borderRadius:20},postTopic:{fontSize:15,fontWeight:"800",color:"#24113F",marginTop:13},body:{fontSize:14,lineHeight:21,color:"#24113F",marginTop:10},actions:{flexDirection:"row",flexWrap:"wrap",gap:17,borderTopWidth:1,borderTopColor:"#F1EBFC",marginTop:14,paddingTop:11},action:{fontSize:11,color:"#746987",fontWeight:"700"},liked:{color:"#6D28D9"},danger:{color:"#B91C45"},comments:{marginTop:12,paddingTop:10,borderTopWidth:1,borderTopColor:"#E7DEFA"},comment:{paddingVertical:9,borderBottomWidth:1,borderBottomColor:"#F1EBFC"},commentAuthor:{fontSize:10,fontWeight:"800",color:"#6D28D9"},commentBody:{fontSize:12,lineHeight:18,color:"#24113F",marginTop:4},reply:{marginLeft:13,marginTop:9,paddingLeft:10,borderLeftWidth:2,borderLeftColor:"#C4B0F5"},replyComposer:{flexDirection:"row",alignItems:"center",gap:10,marginTop:9},replyInput:{flex:1,minHeight:40,borderWidth:1,borderColor:"#E9E1F1",borderRadius:13,paddingHorizontal:10,color:"#24113F",fontSize:12},link:{color:"#6D28D9",fontSize:11,fontWeight:"800"},emptyReply:{fontSize:11,color:"#746987",paddingVertical:8},inline:{flexDirection:"row",alignItems:"center",gap:14,marginTop:8},smallPrimary:{backgroundColor:"#5B21B6",paddingVertical:9,paddingHorizontal:12,borderRadius:13},smallPrimaryText:{color:"#FFFFFF",fontSize:11,fontWeight:"700"},empty:{padding:18,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E9E1F1",borderRadius:16},emptyTitle:{fontSize:16,fontWeight:"800",color:"#24113F"}
});
