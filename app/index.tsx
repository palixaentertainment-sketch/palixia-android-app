import {Redirect} from "expo-router";
import {ActivityIndicator,View} from "react-native";
import {useAuth} from "../providers/AuthProvider";
export default function Index(){const {session,loading}=useAuth();if(loading)return <View style={{flex:1,backgroundColor:"#FFFFFF",alignItems:"center",justifyContent:"center"}}><ActivityIndicator color="#6D28D9"/></View>;return <Redirect href={session?"/(tabs)":"/sign-in"}/>;}