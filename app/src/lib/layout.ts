import { useWindowDimensions } from 'react-native';

/** A partir daqui (iPad deitado, notebook) as telas usam layout em colunas. */
export const WIDE_BREAKPOINT = 900;

export function useLayout() {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    wide: width >= WIDE_BREAKPOINT,
    /** Tela alta (iPad em pé, monitor): centraliza em vez de grudar o conteúdo nas bordas. */
    tall: height >= 900,
  };
}
