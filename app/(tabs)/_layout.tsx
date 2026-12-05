import {Tabs} from "expo-router";
import {Ionicons} from "@expo/vector-icons";

export default function TabLayout(){
  return <Tabs screenOptions={{
    headerShown:false,
    tabBarHideOnKeyboard:true,
    sceneStyle:{backgroundColor:"#F7F4FC"},
    tabBarStyle:{display:"none"},
    tabBarItemStyle:{borderRadius:24,marginHorizontal:3,marginVertical:3},
    tabBarActiveBackgroundColor:"#6D28D9",
    tabBarActiveTintColor:"#FFFFFF",
    tabBarInactiveTintColor:"#C7B9DA",
    tabBarLabelStyle:{fontSize:9,fontWeight:"700"}
  }}>
    <Tabs.Screen name="index" options={{title:"Home",tabBarIcon:({color,size})=><Ionicons name="home-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="discover" options={{title:"Discover",tabBarIcon:({color,size})=><Ionicons name="search-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="community" options={{title:"Community",tabBarIcon:({color,size})=><Ionicons name="chatbubbles-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="library" options={{title:"Library",tabBarIcon:({color,size})=><Ionicons name="bookmarks-outline" color={color} size={size}/>}}/>
    <Tabs.Screen name="profile" options={{title:"Profile",tabBarIcon:({color,size})=><Ionicons name="person-outline" color={color} size={size}/>}}/>
  </Tabs>;
}