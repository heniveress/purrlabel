import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Button, HelperText, Text, TextInput } from 'react-native-paper';
import { z } from 'zod';

import { Colors } from '@/constants/theme';

const schema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  email: z.email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  onSubmit: (username: string, email: string, password: string) => void;
  isLoading: boolean;
  error: string | null;
}

export function RegisterForm({ onSubmit, isLoading, error }: Props) {
  const [passwordVisible, setPasswordVisible] = useState(false);

  const { control, handleSubmit, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: '', email: '', password: '' },
  });

  return (
    <>
      <Text
        variant="headlineLarge"
        style={{ fontWeight: 'bold', marginBottom: 8, alignSelf: 'center' }}
      >
        Create account
      </Text>
      <Text
        variant="bodyLarge"
        style={{ color: Colors.onSurfaceVariant, marginBottom: 32, alignSelf: 'center' }}
      >
        Join thousands of conscious cat owners.
      </Text>

      {error ? (
        <HelperText type="error" visible style={{ marginBottom: 8 }}>
          {error}
        </HelperText>
      ) : null}

      <Controller
        control={control}
        name="username"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            label="Username"
            mode="outlined"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            autoCapitalize="none"
            placeholder="fluffylover"
            error={!!formState.errors.username}
            theme={{ roundness: 16 }}
            style={{ marginBottom: 4, backgroundColor: Colors.surface }}
          />
        )}
      />
      <HelperText type="error" visible={!!formState.errors.username}>
        {formState.errors.username?.message}
      </HelperText>

      <Controller
        control={control}
        name="email"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            label="Email Address"
            mode="outlined"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="hello@purrlabel.com"
            error={!!formState.errors.email}
            theme={{ roundness: 16 }}
            style={{ marginBottom: 4, backgroundColor: Colors.surface }}
          />
        )}
      />
      <HelperText type="error" visible={!!formState.errors.email}>
        {formState.errors.email?.message}
      </HelperText>

      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextInput
            label="Password"
            mode="outlined"
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            secureTextEntry={!passwordVisible}
            right={
              <TextInput.Icon
                icon={passwordVisible ? 'eye-off' : 'eye'}
                onPress={() => setPasswordVisible((v) => !v)}
              />
            }
            error={!!formState.errors.password}
            theme={{ roundness: 16 }}
            style={{ marginBottom: 4, backgroundColor: Colors.surface }}
          />
        )}
      />
      <HelperText type="error" visible={!!formState.errors.password}>
        {formState.errors.password?.message}
      </HelperText>

      <Button
        mode="contained"
        onPress={handleSubmit((data) => onSubmit(data.username, data.email, data.password))}
        loading={isLoading}
        disabled={isLoading}
        contentStyle={{ paddingVertical: 6 }}
        style={{
          borderRadius: 100,
          marginTop: 8,
          marginBottom: 24,
        }}
        labelStyle={{ fontWeight: '700' }}
      >
        Get Started →
      </Button>
    </>
  );
}
