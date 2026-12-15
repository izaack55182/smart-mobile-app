import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSession } from '@/features/auth/session';
import { ApiError } from '@/lib/api';

export function LoginScreen() {
  const { signIn } = useSession();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy || !username.trim() || !password) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(username.trim(), password, `${Platform.OS} ${Platform.Version}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo iniciar sesión.');
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 justify-center gap-3 bg-background p-6"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Text className="mb-3 text-center text-3xl font-inter-bold text-foreground">Smart Mobile</Text>
      <Input placeholder="Usuario" autoCapitalize="none" autoCorrect={false} value={username} onChangeText={setUsername} />
      <Input placeholder="Contraseña" secureTextEntry value={password} onChangeText={setPassword} onSubmitEditing={submit} />
      {error && <Text className="text-destructive">{error}</Text>}
      <Button label="Entrar" onPress={submit} loading={busy} />
    </KeyboardAvoidingView>
  );
}
