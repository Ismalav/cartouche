-- Écrit dans la run par Cartouche (mgba.cjs), qui remplace PORT et JETON, puis lancé par mGBA avec le jeu.
-- Il répond aux demandes de Cartouche, une par ligne : « numéro demande arguments ».
local cartouche = socket.connect("127.0.0.1", PORT)
local reste = ""

local function hexa(octets)
  return (octets:gsub(".", function(c) return string.format("%02x", c:byte()) end))
end

local demandes = {
  image = function() return tostring(emu:currentFrame()) end,
  lire = function(x)
    local place, taille = x:match("^(%d+) (%d+)$")
    return hexa(emu:readRange(tonumber(place), tonumber(taille)))
  end,
  -- Pour les PV d'un Pokémon mort pour de bon et les objets d'événement.
  ecrire = function(x)
    local place, valeur = x:match("^(%d+) (%d+)$")
    emu:write16(tonumber(place), tonumber(valeur))
    return "true"
  end,
  -- 31 : tout ce que mGBA sait garder. 30 : pareil, sans l'image. La sauvegarde du jeu revient avec l'état.
  sauver = function(x) return tostring(emu:saveStateFile(x, 31)) end,
  charger = function(x) return tostring(emu:loadStateFile(x, 30)) end,
  redemarrer = function()
    emu:reset()
    return "true"
  end,
  photo = function(x)
    emu:screenshot(x)
    return "true"
  end,
}

if cartouche then
  cartouche:send("JETON\n")
  cartouche:add("received", function()
    while true do
      local recu = cartouche:receive(4096)
      if not recu or #recu == 0 then break end
      reste = reste .. recu
      if #recu < 4096 then break end
    end
    while true do
      local ligne, suite = reste:match("^([^\n]*)\n(.*)$")
      if not ligne then break end
      reste = suite
      local n, quoi, x = ligne:match("^(%d+) (%a+) ?(.*)$")
      local f = demandes[quoi]
      if f then
        local bon, r = pcall(f, x)
        cartouche:send(n .. " " .. (bon and r or "false") .. "\n")
      end
    end
  end)
end
