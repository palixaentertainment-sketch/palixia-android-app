import { Redirect } from "expo-router";
import { ActivityIndicator,View } from "react-native";
import { useAuth } from "../providers/AuthProvider";
export default function Index(){const {session,loading}=useAuth();if(loading)return <View style={{flex:1,backgroundColor:"#10091B",alignItems:"center",justifyContent:"center"}}><ActivityIndicator color="#C9A7FF"/></View>;return <Redirect href={session?"/(tabs)":"/sign-in"}/>;}