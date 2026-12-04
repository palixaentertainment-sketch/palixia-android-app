import {Redirect} from "expo-router";
import {ActivityIndicator,View} from "react-native";
import {useAuth} from "../providers/AuthProvider";

export default function Index(){
  const {loading}=useAuth();
  if(loading){
    return <View style={{flex:1,backgroundColor:"#FFFFFF",alignItems:"center",justifyContent:"center"}}>
      <ActivityIndicator color="#6D28D9"/>
    </View>;
  }
  // Palixia is browsable without an account. Sign-in is requested only
  // when a reader uses an account-only feature.
  return <Redirect href="/(tabs)"/>;
}