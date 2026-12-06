import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { shuffledDeck } from '@tarneeb/engine';

export default function App() {
  const deck = shuffledDeck(1);
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Tarneeb Mobile Scaffold</Text>
      <Text>@tarneeb/engine loaded OK</Text>
      <Text>Shuffled deck size from engine: {deck.length}</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  title: {
    fontWeight: 'bold',
  },
});
