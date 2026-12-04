import {Tabs} from "expo-router";
import {Ionicons} from "@expo/vector-icons";

export default function TabLayout(){
  return <Tabs screenOptions={{
    headerShown:false,
    sceneStyle:{backgroundColor:"#FFFFFF"},
    tabBarStyle:{backgroundColor:"#FFFFFF",borderTopColor:"#E7DEFA",height:64,paddingTop:7,paddingBottom:7,elevation:8},
    tabBarActiveTintColor:"#6D28D9",
    tabBarInactiveTintColor:"#655B80",
    tabBarLabelStyle:{fontSize:10,fontWeight:"600"}
  }}>
    <Tabs.Screen name="index" options={{title:"Home",tabBarIcon:({color,size})=><Ionicons name="home-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="discover" options={{title:"Discover",tabBarIcon:({color,size})=><Ionicons name="search-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="community" options={{title:"Community",tabBarIcon:({color,size})=><Ionicons name="chatbubbles-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="library" options={{title:"Library",tabBarIcon:({color,size})=><Ionicons name="bookmarks-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="profile" options={{title:"Profile",tabBarIcon:({color,size})=><Ionicons name="person-outline" color={color} size={size}/>}}/>
  </Tabs>;
}