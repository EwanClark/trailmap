import { useState } from 'react';
import { StyleProp, TextInput, TextStyle } from 'react-native';

import { useApp } from '../lib/store';

type Props = {
  name: string;
  onChange: (name: string) => void;
  onDone?: () => void;
  autoFocus?: boolean;
  style?: StyleProp<TextStyle>;
};

// The box can be empty while typing, but the old name is kept until there's a new one
export function NameInput({ name, onChange, onDone, autoFocus, style }: Props) {
  const { colours } = useApp();
  const [text, setText] = useState(name);
  const [oldName, setOldName] = useState(name);

  return (
    <TextInput
      style={[style, { color: colours.text }]}
      autoFocus={autoFocus}
      value={text}
      placeholder={oldName}
      placeholderTextColor={colours.muted}
      onFocus={() => setOldName(name)}
      onChangeText={(newText) => {
        setText(newText);
        onChange(newText.trim() || oldName);
      }}
      onBlur={() => {
        setText(name);
        onDone?.();
      }}
    />
  );
}
