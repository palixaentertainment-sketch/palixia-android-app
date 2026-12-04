import {Tabs} from "expo-router";
import {Ionicons} from "@expo/vector-icons";

export default function TabLayout(){
  return <Tabs screenOptions={{
    headerShown:false,
    sceneStyle:{backgroundColor:"#F7F4FC"},
    tabBarStyle:{backgroundColor:"#24113F",borderTopColor:"#3D285B",height:70,paddingTop:9,paddingBottom:9,elevation:14,borderTopWidth:0},
    tabBarActiveTintColor:"#DCCBFA",
    tabBarInactiveTintColor:"#A99ABF",
    tabBarLabelStyle:{fontSize:10,fontWeight:"700"}
  }}>
    <Tabs.Screen name="index" options={{title:"Home",tabBarIcon:({color,size})=><Ionicons name="home-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="discover" options={{title:"Discover",tabBarIcon:({color,size})=><Ionicons name="search-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="community" options={{title:"Community",tabBarIcon:({color,size})=><Ionicons name="chatbubbles-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="library" options={{title:"Library",tabBarIcon:({color,size})=><Ionicons name="bookmarks-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="profile" options={{title:"Profile",tabBarIcon:({color,size})=><Ionicons name="person-outline" color={color} size={size}/>}}/>
  </Tabs>;
}