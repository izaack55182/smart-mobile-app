import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Text } from "@/components/ui/text";
import { StatusButton } from "@/components/ui/status-button";
import { TextField } from "@/components/form-field/text";
import { useFeedback } from "@/components/feedback/feedback-provider";
import { useSession } from "@/features/auth/session";
import { ApiError } from "@/lib/api";
import { Logo } from "@/routes/layout/components/logo";

const schema = z.object({
  username: z.string().trim().min(1, "Ingresa tu usuario."),
  password: z.string().min(1, "Ingresa tu contraseña."),
});
type LoginValues = z.infer<typeof schema>;

export function LoginScreen() {
  const { signIn } = useSession();
  const feedback = useFeedback();
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: "", password: "" },
  });

  const onValid = handleSubmit(async ({ username, password }) => {
    try {
      await signIn(username, password, `${Platform.OS} ${Platform.Version}`);
    } catch (e) {
      feedback.error({
        title: "No se pudo iniciar sesión",
        description: e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Inténtalo de nuevo.",
      });
    }
  });
  const submit = () => void onValid();

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerClassName="flex-grow justify-center px-6 pb-10"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="items-center px-4">
            <Logo variant="symbol" width={110} />
          </View>

          <View className="mb-6 mt-10 items-center gap-2">
            <Text className="text-center text-h2 font-inter-bold text-foreground">
              Te damos la bienvenida
            </Text>
            <Text className="text-center text-body-md text-muted-foreground">
              Ingresa con tu usuario para continuar
            </Text>
          </View>

          <View className="gap-3">
            <TextField
              control={control}
              name="username"
              inputProps={{
                placeholder: "Usuario",
                autoCapitalize: "none",
                autoCorrect: false,
                textContentType: "username",
                returnKeyType: "next",
              }}
            />
            <TextField
              control={control}
              name="password"
              inputProps={{
                placeholder: "Contraseña",
                secureTextEntry: true,
                autoCapitalize: "none",
                textContentType: "password",
                returnKeyType: "go",
                onSubmitEditing: submit,
              }}
            />

            <StatusButton label="Entrar" onPress={submit} status={isSubmitting ? "pending" : "idle"} className="mt-2" />
          </View>

          <Text className="mt-8 text-center text-body-xs text-muted-foreground">
            ¿Problemas para ingresar? Contacta a tu administrador.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
