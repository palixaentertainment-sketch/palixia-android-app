import {useEffect,useState} from "react";
import {ActivityIndicator,ScrollView,StyleSheet,Text,View} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {useLocalSearchParams} from "expo-router";
type Cached={id:string;bookId:string;bookTitle:string;chapterNumber:number;title:string;content:string};
const KEY="palixia-offline-chapters-v1";
export default function OfflineRead(){const {id}=useLocalSearchParams<{id:string}>();const [item,setItem]=useState<Cached|null>(null);const [loading,setLoading]=useState(true);
 useEffect(()=>{AsyncStorage.getItem(KEY).then(raw=>{const rows=raw?JSON.parse(raw):[];setItem(rows.find((x:Cached)=>x.id===id)||null);}).finally(()=>setLoading(false));},[id]);
 if(loading)return <View style={s.center}><ActivityIndicator color="#6D28D9"/></View>;
 if(!item)return <View style={s.center}><Text style={s.title}>Chapter not saved</Text></View>;
 const paragraphs=item.content.replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi,"\n\n").replace(/<br\s*\/?\s*>/gi,"\n").replace(/<[^>]*>/g,"").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").split(/\n\s*\n|\n/).map(x=>x.trim()).filter(Boolean);
 return <ScrollView style={s.page} contentContainerStyle={s.content}><Text style={s.book}>{item.bookTitle}</Text><Text style={s.chapter}>CHAPTER {item.chapterNumber}</Text><Text style={s.title}>{item.title}</Text><View style={s.rule}/>{paragraphs.map((p,i)=><Text key={i} style={s.paragraph}>{p}</Text>)}</ScrollView>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:"#FCFAFF"},content:{paddingHorizontal:25,paddingTop:32,paddingBottom:60},center:{flex:1,alignItems:"center",justifyContent:"center"},book:{fontSize:10,fontWeight:"900",letterSpacing:1,color:"#6D28D9"},chapter:{fontSize:9,fontWeight:"900",letterSpacing:1.4,color:"#8B819F",marginTop:24},title:{fontSize:28,lineHeight:36,fontWeight:"900",color:"#24113F",marginTop:8},rule:{height:1,backgroundColor:"#E9E1F1",marginVertical:25},paragraph:{fontFamily:"Georgia",fontSize:18,lineHeight:32,color:"#352653",marginBottom:20}});
