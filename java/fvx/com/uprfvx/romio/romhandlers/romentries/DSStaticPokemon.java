package com.uprfvx.romio.romhandlers.romentries;

import com.uprfvx.romio.gamedata.Species;
import com.uprfvx.romio.newnds.NARCArchive;
import com.uprfvx.romio.romhandlers.AbstractDSRomHandler;
import com.uprfvx.romio.romhandlers.Gen5RomHandler;

import java.util.Arrays;
import java.util.Map;

public class DSStaticPokemon {

    protected InFileEntry[] speciesEntries;
    protected InFileEntry[] formeEntries;
    protected InFileEntry[] levelEntries;
    // Cartouche : de combien chaque script est décalé dans cette version du jeu.
    private Map<Integer, Integer> decalages = Map.of();

    public DSStaticPokemon(InFileEntry[] speciesEntries, InFileEntry[] formeEntries, InFileEntry[] levelEntries) {
        this.speciesEntries = speciesEntries;
        this.formeEntries = formeEntries;
        this.levelEntries = levelEntries;
    }

    public Species getPokemon(AbstractDSRomHandler parent, NARCArchive scriptNARC) {
        // TODO: made AbstractDSRomHandler.readWord/writeWord public for this to work. Kind of ugly.
        int numero = parent.readWord(scriptNARC.files.get(speciesEntries[0].getFile()), place(speciesEntries[0]));
        // Cartouche : un hack numérote autrement ses espèces.
        return parent.getSpecies().get(parent instanceof Gen5RomHandler g ? g.depuisRom(numero) : numero);
    }

    public void setPokemon(AbstractDSRomHandler parent, NARCArchive scriptNARC, Species pk) {
        int value = parent instanceof Gen5RomHandler g ? g.versRom(pk.getBaseNumber()) : pk.getBaseNumber();
        for (InFileEntry speciesEntry : speciesEntries) {
            byte[] file = scriptNARC.files.get(speciesEntry.getFile());
            parent.writeWord(file, place(speciesEntry), value);
        }
    }

    public int getForme(NARCArchive scriptNARC) {
        if (formeEntries.length == 0) {
            return 0;
        }
        byte[] file = scriptNARC.files.get(formeEntries[0].getFile());
        return file[place(formeEntries[0])];
    }

    public void setForme(NARCArchive scriptNARC, int forme) {
        for (InFileEntry formeEntry : formeEntries) {
            byte[] file = scriptNARC.files.get(formeEntry.getFile());
            file[place(formeEntry)] = (byte) forme;
        }
    }

    public int getLevelCount() {
        return levelEntries.length;
    }

    public int getLevel(NARCArchive scriptOrMapNARC, int i) {
        if (levelEntries.length <= i) {
            return 1;
        }
        byte[] file = scriptOrMapNARC.files.get(levelEntries[i].getFile());
        return file[place(levelEntries[i])];
    }

    public void setLevel(NARCArchive scriptOrMapNARC, int level, int i) {
        if (levelEntries.length > i) { // Might not have a level entry e.g., it's an egg
            byte[] file = scriptOrMapNARC.files.get(levelEntries[i].getFile());
            file[place(levelEntries[i])] = (byte) level;
        }
    }

    public void decaler(Map<Integer, Integer> decalages) {
        this.decalages = decalages;
    }

    private int place(InFileEntry entree) {
        return entree.getOffset() + decalages.getOrDefault(entree.getFile(), 0);
    }

    /** La même espèce partout, et de vrais niveaux : les places sont les bonnes pour cette ROM. */
    public boolean estBienPlace(NARCArchive scripts, int dernier) {
        int[] especes = Arrays.stream(speciesEntries).mapToInt(e -> mot(scripts, e)).distinct().toArray();
        return especes.length == 1 && especes[0] > 0 && especes[0] <= dernier
                && Arrays.stream(levelEntries).mapToInt(e -> mot(scripts, e)).allMatch(n -> n > 0 && n <= 100);
    }

    private int mot(NARCArchive scripts, InFileEntry entree) {
        byte[] script = scripts.files.get(entree.getFile());
        int place = place(entree);
        return place + 1 < script.length ? (script[place] & 0xFF) | (script[place + 1] & 0xFF) << 8 : -1;
    }

    @Override
    public String toString() {
        return "DSStaticPokemon{" +
                "speciesEntries=" + Arrays.toString(speciesEntries) +
                ", formeEntries=" + Arrays.toString(formeEntries) +
                ", levelEntries=" + Arrays.toString(levelEntries) +
                '}';
    }
}
