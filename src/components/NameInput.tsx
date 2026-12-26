import { useState } from 'react';
import { StyleProp, TextInput, TextInputProps, TextStyle } from 'react-native';

import { useApp } from '../lib/store';

type Props = {
  name: string;
  onChange: (name: string) => void;
  onDone?: () => void;
  autoFocus?: boolean;
  style?: StyleProp<TextStyle>;
} & Pick<TextInputProps, 'placeholder' | 'keyboardType' | 'maxLength' | 'accessibilityLabel'>;

// The box can be empty while typing, but the old name is kept until there's a new one
export function NameInput({ name, onChange, onDone, placeholder, style, ...props }: Props) {
  const { colours } = useApp();
  // Null when you're not typing, so it shows the saved name
  const [text, setText] = useState<string | null>(null);
  const [oldName, setOldName] = useState(name);

  return (
    <TextInput
      {...props}
      style={[style, { color: colours.text }]}
      value={text ?? name}
      placeholder={oldName || placeholder}
      placeholderTextColor={colours.muted}
      onFocus={() => setOldName(name)}
      onChangeText={(newText) => {
        setText(newText);
        onChange(newText.trim() || oldName);
      }}
      onBlur={() => {
        setText(null);
        onDone?.();
      }}
    />
  );
}
