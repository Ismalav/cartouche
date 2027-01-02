package com.uprfvx.romio.romhandlers;

/**
 * La compression des images de pokeemerald-expansion, réécrite d'après son décompresseur. Une liste de symboles de
 * seize bits et une liste d'instructions, chacune écrite telle quelle ou en tANS : un automate de 64 états, où les
 * symboles les plus fréquents prennent le moins de bits.
 */
final class Smol {

    private static final int ETATS = 64;
    private static final int SYMBOLES = 2, SYMBOLES_ECARTS = 3, INSTRUCTIONS = 4, LES_DEUX = 5, LES_DEUX_ECARTS = 6;

    private final byte[] rom;
    private int bit, etat;

    private Smol(byte[] rom) {
        this.rom = rom;
    }

    static boolean reconnait(byte[] rom, int o) {
        int mode = rom[o] & 15;
        return mode >= 1 && mode <= LES_DEUX_ECARTS;
    }

    static byte[] lire(byte[] rom, int o) {
        return new Smol(rom).lireImage(o);
    }

    private int mot(int o) {
        return rom[o] & 0xFF | (rom[o + 1] & 0xFF) << 8 | (rom[o + 2] & 0xFF) << 16 | rom[o + 3] << 24;
    }

    private byte[] lireImage(int o) {
        int tete = mot(o), suite = mot(o + 4);
        int mode = tete & 15, taille = (tete >>> 4 & 0x3FFF) * 4, nombre = tete >>> 18;
        int instructions = suite >>> 19, flux = suite >>> 6 & 0x1FFF;
        etat = suite & 63;
        boolean codees = mode == INSTRUCTIONS || mode == LES_DEUX || mode == LES_DEUX_ECARTS;
        boolean ecarts = mode == SYMBOLES_ECARTS || mode == LES_DEUX_ECARTS;
        boolean symbolesCodes = ecarts || mode == SYMBOLES || mode == LES_DEUX;
        int ici = o + 8, frequences = ici;
        ici += 12 * ((codees ? 1 : 0) + (symbolesCodes ? 1 : 0));
        bit = ici * 8;
        ici += codees || symbolesCodes ? flux * 4 : 0;

        int[] ordres = new int[instructions], symboles = new int[nombre];
        if (codees) {
            int[] table = table(frequences);
            for (int i = 0; i < instructions; i++) ordres[i] = suivant(table) | suivant(table) << 4;
            frequences += 12;
        }
        if (symbolesCodes) {
            int[] table = table(frequences);
            for (int i = 0, dernier = 0; i < nombre; i++) {
                for (int q = 0; q < 16; q += 4) {
                    int lu = suivant(table);
                    dernier = ecarts ? dernier + lu & 15 : lu;
                    symboles[i] |= dernier << q;
                }
            }
        } else {
            for (int i = 0; i < nombre; i++, ici += 2) symboles[i] = mot(ici) & 0xFFFF;
        }
        if (!codees) for (int i = 0; i < instructions; i++) ordres[i] = rom[ici + i] & 0xFF;
        return derouler(ordres, symboles, taille);
    }

    /** Pour chaque état : le symbole, le nombre de bits à lire, et l'état suivant avant ces bits. */
    private int[] table(int o) {
        int[] frequences = new int[16], table = new int[ETATS];
        for (int i = 0; i < 3; i++) {
            int paquet = mot(o + i * 4);
            for (int k = 0; k < 5; k++) frequences[i * 5 + k] = paquet >>> 6 * k & 63;
            frequences[15] += paquet >>> 30 << 2 * i;
        }
        int n = 0;
        for (int symbole = 0; symbole < 16; symbole++) {
            for (int j = frequences[symbole]; j < 2 * frequences[symbole]; j++) {
                int bits = Integer.numberOfLeadingZeros(j) - Integer.numberOfLeadingZeros(ETATS);
                table[n++] = symbole | bits << 4 | (j << bits) - ETATS << 8;
            }
        }
        return table;
    }

    private int suivant(int[] table) {
        int ligne = table[etat];
        etat = ligne >> 8;
        for (int i = 0; i < (ligne >> 4 & 15); i++, bit++) etat += (rom[bit >> 3] >> (bit & 7) & 1) << i;
        return ligne & 15;
    }

    private static byte[] derouler(int[] ordres, int[] symboles, int taille) {
        byte[] image = new byte[taille];
        int ici = 0, symbole = 0;
        for (int i = 0; i < ordres.length; ) {
            int longueur = ordres[i] & 127;
            if (ordres[i++] > 127) longueur |= ordres[i++] << 7;
            int recul = ordres[i] & 127;
            if (ordres[i++] > 127) recul |= ordres[i++] << 7;
            // Sans longueur, le second nombre dit combien de symboles recopier.
            for (int k = 0; k < (longueur == 0 ? recul : 1); k++, ici += 2, symbole++) {
                image[ici] = (byte) symboles[symbole];
                image[ici + 1] = (byte) (symboles[symbole] >> 8);
            }
            for (int k = 0; k < longueur * 2; k++, ici++) image[ici] = image[ici - recul * 2];
        }
        return image;
    }
}
