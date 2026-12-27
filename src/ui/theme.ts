import { StyleSheet } from 'react-native';

// Taken from the stationery of applying: inland-letter blue, white form paper, blue-black ink and the violet of an office stamp.
export const C = {
  inland: '#D6E5EE',
  sheet: '#FFFFFF',
  ink: '#14233A',
  soft: '#4D5D74',
  rule: '#CBD9E3',
  stamp: '#5B3A9E',
  wash: '#EFEAF8',
  red: '#B3261E',
};

export const F = { body: 'Mukta_400Regular', semi: 'Mukta_600SemiBold', bold: 'Mukta_800ExtraBold' };

export const T = StyleSheet.create({
  title: { fontFamily: F.bold, fontSize: 28, lineHeight: 36, color: C.ink },
  head: { fontFamily: F.bold, fontSize: 19, lineHeight: 26, color: C.ink },
  job: { fontFamily: F.semi, fontSize: 16.5, lineHeight: 23, color: C.ink },
  body: { fontFamily: F.body, fontSize: 16, lineHeight: 24, color: C.ink },
  small: { fontFamily: F.body, fontSize: 14, lineHeight: 20, color: C.soft },
});
