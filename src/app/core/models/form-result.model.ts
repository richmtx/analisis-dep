/** Resultado de un partido pasado: W = ganó, D = empató, L = perdió. */
export type FormResult = 'W' | 'D' | 'L';

export interface TeamForm {
  home: FormResult[];
  away: FormResult[];
}
