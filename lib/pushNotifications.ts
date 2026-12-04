import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import {Platform} from "react-native";
import {supabase} from "./supabase";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true
  })
});

export async function saveExpoPushToken(userId:string, token:string) {
  const now=new Date().toISOString();
  const {error}=await supabase.from("device_push_tokens").upsert({
    user_id:userId,
    expo_push_token:token,
    platform:Platform.OS==="ios"?"ios":"android",
    updated_at:now,
    last_seen_at:now
  },{onConflict:"user_id,expo_push_token"});
  if(error) throw error;
}

export async function registerForPushNotifications(userId:string) {
  if(Platform.OS!=="android"&&Platform.OS!=="ios") return null;
  const projectId=Constants.easConfig?.projectId??Constants.expoConfig?.extra?.eas?.projectId;
  // Do not prompt readers until the app is linked to its real Expo project.
  if(!projectId) return null;

  if(Platform.OS==="android") {
    await Notifications.setNotificationChannelAsync("palixia-updates",{
      name:"Palixia updates",
      description:"Reading, writing and community updates",
      importance:Notifications.AndroidImportance.HIGH,
      vibrationPattern:[0,180,100,180],
      lightColor:"#6D28D9"
    });
  }
  const current=await Notifications.getPermissionsAsync();
  const permission=current.granted?current:await Notifications.requestPermissionsAsync();
  if(!permission.granted) return null;

  const token=(await Notifications.getExpoPushTokenAsync({projectId})).data;
  await saveExpoPushToken(userId,token);
  return token;
}
