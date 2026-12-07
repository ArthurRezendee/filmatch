import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Participant } from './api';

/** O progresso (o que já foi votado) fica no servidor; aqui só a identidade na sala. */
export type StoredSession = {
  token: string;
  participant: Participant;
};

const sessionKey = (code: string) => `filmatch:session:${code}`;

export const storage = {
  async getSession(code: string): Promise<StoredSession | null> {
    const raw = await AsyncStorage.getItem(sessionKey(code));
    if (!raw) return null;
    const { token, participant } = JSON.parse(raw);
    return { token, participant };
  },
  saveSession: (code: string, session: StoredSession) =>
    AsyncStorage.setItem(sessionKey(code), JSON.stringify(session)),

  getName: () => AsyncStorage.getItem('filmatch:name'),
  saveName: (name: string) => AsyncStorage.setItem('filmatch:name', name),
};
