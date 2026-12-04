import { SafeAreaView, StyleSheet, Text, View } from "react-native";

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.brand}>palixia</Text>
        <Text style={styles.tagline}>READ · PUBLISH · CONNECT</Text>
        <View style={styles.panel}>
          <Text style={styles.heading}>Stories begin here.</Text>
          <Text style={styles.body}>
            Discover independent fiction, follow the writers you love, and keep
            your reading journey in one place.
          </Text>
          <Text style={styles.status}>App foundation in progress</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#10091B" },
  container: { flex: 1, padding: 24, justifyContent: "center" },
  brand: { color: "#C9A7FF", fontSize: 38, fontWeight: "800", letterSpacing: -1 },
  tagline: { color: "#A99BB9", fontSize: 11, letterSpacing: 2, marginTop: 6 },
  panel: { marginTop: 42, padding: 22, borderRadius: 22, backgroundColor: "#211532", borderWidth: 1, borderColor: "#3D2856" },
  heading: { color: "#FFFFFF", fontSize: 27, fontWeight: "700" },
  body: { color: "#D1C6DE", fontSize: 15, lineHeight: 23, marginTop: 12 },
  status: { color: "#C9A7FF", fontSize: 12, fontWeight: "600", marginTop: 24 }
});