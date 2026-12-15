import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function ComingSoon({ title }: { title: string }) {
  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1 items-center justify-center gap-1 pb-24">
        <Text className="text-2xl font-bold text-foreground">{title}</Text>
        <Text className="text-muted">Próximamente</Text>
      </View>
    </SafeAreaView>
  );
}
