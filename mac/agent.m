// L'agent de Cartouche sur Mac. macOS ne laisse pas un programme déplacer les fenêtres d'un autre, lui
// envoyer des touches ni lire sa mémoire : cette bibliothèque, chargée dans l'émulateur au lancement
// (DYLD_INSERT_LIBRARIES), le fait de l'intérieur, sans autorisation à demander au joueur.
//
// Deux sockets, dans un dossier que seul ce joueur peut ouvrir. Leur chemin vient de CARTOUCHE_AGENT :
//  - <chemin>   : ordres et réponses, une ligne JSON chacun (electron/lib/plateforme/mac/agents.cjs) ;
//  - <chemin>.m : lecture de la mémoire, en binaire (electron/lib/plateforme/mac/processus.cjs).
// Coordonnées : en points, depuis le coin en haut à gauche de l'écran principal.
#import <AudioToolbox/AudioToolbox.h>
#import <Cocoa/Cocoa.h>
#import <QuartzCore/QuartzCore.h>
#import <ScreenCaptureKit/ScreenCaptureKit.h>
#import <mach/mach.h>
#import <mach/mach_vm.h>
#import <sys/socket.h>
#import <sys/un.h>

static int prise = -1;
/** Les fenêtres tenues par Cartouche : numéro → visible ou non. */
static NSMutableDictionary<NSNumber *, NSNumber *> *tenues;
/** Les fenêtres percées pour la fiche : numéro → trou, depuis leur coin en bas à gauche. */
static NSMutableDictionary<NSNumber *, NSValue *> *trous;

static void dire(NSDictionary *message) {
  NSMutableData *ligne = [[NSJSONSerialization dataWithJSONObject:message options:0 error:nil] mutableCopy];
  [ligne appendBytes:"\n" length:1];
  @synchronized(NSApplication.class) {
    const char *place = ligne.bytes;
    size_t reste = ligne.length;
    while (reste) {
      ssize_t ecrit = write(prise, place, reste);
      if (ecrit <= 0) return;
      place += ecrit;
      reste -= ecrit;
    }
  }
}

/* ---- Fenêtres ---- */

static CGFloat hautPrincipal(void) { return NSMaxY(NSScreen.screens.firstObject.frame); }
static NSWindow *fenetre(NSNumber *numero) {
  return numero ? [NSApp windowWithWindowNumber:numero.integerValue] : nil;
}

static NSArray *fenetres(void) {
  NSMutableArray *liste = [NSMutableArray array];
  for (NSWindow *f in NSApp.windows) {
    if (!f.visible || f.windowNumber <= 0) continue;
    NSRect c = f.frame;
    [liste addObject:@{@"n" : @(f.windowNumber), @"titre" : f.title ?: @"", @"l" : @(c.size.width), @"h" : @(c.size.height)}];
  }
  return liste;
}

/** macOS ne laisse pas passer la souris par un trou : la fenêtre l'ignore tant qu'elle est au-dessus. */
static void suivreSouris(void) {
  if (NSEvent.pressedMouseButtons) return;
  for (NSNumber *numero in trous) {
    NSWindow *f = fenetre(numero);
    NSPoint souris = [f convertPointFromScreen:NSEvent.mouseLocation];
    BOOL ignorer = !tenues[numero].boolValue || NSPointInRect(souris, trous[numero].rectValue);
    if (f && f.ignoresMouseEvents != ignorer) f.ignoresMouseEvents = ignorer;
  }
}

/** Cartouche garde la liste à jour de son côté : elle ne part que si elle a changé. */
static void surveillerFenetres(void) {
  static dispatch_source_t minuterie;
  __block NSArray *derniere = nil;
  minuterie = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, dispatch_get_main_queue());
  dispatch_source_set_timer(minuterie, DISPATCH_TIME_NOW, 50 * NSEC_PER_MSEC, 10 * NSEC_PER_MSEC);
  dispatch_source_set_event_handler(minuterie, ^{
    suivreSouris();
    NSArray *liste = fenetres();
    if ([liste isEqual:derniere]) return;
    derniere = liste;
    dire(@{@"ev" : @"fenetres", @"fenetres" : liste});
  });
  dispatch_resume(minuterie);
}

/**
 * Cachée, une fenêtre reste ouverte mais transparente, et laisse passer la souris : l'émulateur continue
 * de dessiner, et le jeu tourne avant d'être montré.
 */
static void montrer(NSWindow *f, BOOL oui) {
  f.alphaValue = oui ? 1 : 0;
  f.ignoresMouseEvents = !oui;
  tenues[@(f.windowNumber)] = @(oui);
}

/**
 * « trou » : [gauche, haut, droite, bas] dans la fenêtre. L'image n'y est pas dessinée : on y voit la page de
 * Cartouche, et la souris y passe.
 */
static void percer(NSWindow *f, NSArray<NSNumber *> *trou) {
  NSNumber *numero = @(f.windowNumber);
  NSView *vue = f.contentView;
  if (!trou) {
    if (!trous[numero]) return;
    [trous removeObjectForKey:numero];
    vue.layer.mask = nil;
    return;
  }
  CGFloat x = trou[0].doubleValue, l = trou[2].doubleValue - x, h = trou[3].doubleValue - trou[1].doubleValue;
  CGFloat bas = NSHeight(vue.bounds) - trou[3].doubleValue;
  trous[numero] = [NSValue valueWithRect:NSMakeRect(x, bas, l, h)];
  f.opaque = NO;
  f.backgroundColor = NSColor.clearColor;
  CAShapeLayer *masque = [CAShapeLayer layer];
  masque.frame = vue.layer.bounds;
  masque.fillRule = kCAFillRuleEvenOdd;
  CGMutablePathRef forme = CGPathCreateMutable();
  CGPathAddRect(forme, NULL, masque.bounds);
  CGPathAddRect(forme, NULL, CGRectMake(x, vue.layer.contentsAreFlipped ? trou[1].doubleValue : bas, l, h));
  masque.path = forme;
  CGPathRelease(forme);
  vue.layer.mask = masque;
}

static BOOL poser(NSWindow *f, NSDictionary *d) {
  if (!f) return NO;
  if (f.styleMask & NSWindowStyleMaskTitled) {
    f.styleMask = NSWindowStyleMaskBorderless;
    f.hasShadow = NO;
    // Le changement de style retire le clavier à la vue de Qt.
    [f makeFirstResponder:f.contentView];
  }
  CGFloat h = [d[@"h"] doubleValue];
  NSRect cible = NSMakeRect([d[@"x"] doubleValue], hautPrincipal() - [d[@"y"] doubleValue] - h, [d[@"l"] doubleValue], h);
  if (!NSEqualRects(cible, f.frame)) [f setFrame:cible display:YES];
  [f orderWindow:NSWindowAbove relativeTo:[d[@"sur"] integerValue]];
  percer(f, [d[@"trou"] isKindOfClass:NSArray.class] ? d[@"trou"] : nil);
  montrer(f, [d[@"visible"] boolValue]);
  suivreSouris();
  return YES;
}

/** Devant : les fenêtres du jeu passent devant les autres programmes. Rend celle du dessous. */
static NSNumber *monter(void) {
  NSNumber *dessous = nil;
  for (NSNumber *numero in [tenues.allKeys sortedArrayUsingSelector:@selector(compare:)].reverseObjectEnumerator) {
    NSWindow *f = fenetre(numero);
    if (!f || !tenues[numero].boolValue) continue;
    [f orderFrontRegardless];
    dessous = dessous ?: numero;
  }
  return dessous;
}

/** L'image d'une de nos fenêtres, sans l'autorisation d'enregistrer l'écran : elle est à ce programme. */
static void photographier(NSDictionary *d, void (^rendre)(id)) {
  if (@available(macOS 14.4, *)) {
    CGWindowID numero = [d[@"n"] unsignedIntValue];
    [SCShareableContent getCurrentProcessShareableContentWithCompletionHandler:^(SCShareableContent *contenu, NSError *e) {
      SCWindow *trouvee = nil;
      for (SCWindow *f in contenu.windows)
        if (f.windowID == numero) trouvee = f;
      if (!trouvee) return rendre(NSNull.null);
      SCContentFilter *filtre = [[SCContentFilter alloc] initWithDesktopIndependentWindow:trouvee];
      SCStreamConfiguration *reglages = [SCStreamConfiguration new];
      reglages.width = filtre.contentRect.size.width * filtre.pointPixelScale;
      reglages.height = filtre.contentRect.size.height * filtre.pointPixelScale;
      reglages.showsCursor = NO;
      reglages.ignoreShadowsSingleWindow = YES;
      [SCScreenshotManager captureImageWithFilter:filtre configuration:reglages completionHandler:^(CGImageRef image, NSError *e2) {
        if (!image) return rendre(NSNull.null);
        size_t l = CGImageGetWidth(image), h = CGImageGetHeight(image);
        NSMutableData *pixels = [NSMutableData dataWithLength:l * h * 4];
        CGColorSpaceRef couleurs = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        CGContextRef dessin = CGBitmapContextCreate(pixels.mutableBytes, l, h, 8, l * 4, couleurs,
                                                    kCGImageAlphaNoneSkipFirst | kCGBitmapByteOrder32Little);
        CGContextDrawImage(dessin, CGRectMake(0, 0, l, h), image);
        CGContextRelease(dessin);
        CGColorSpaceRelease(couleurs);
        BOOL ecrit = [pixels writeToFile:d[@"fichier"] atomically:NO];
        rendre(ecrit ? @{@"l" : @(l), @"h" : @(h)} : NSNull.null);
      }];
    }];
  } else rendre(NSNull.null);
}

/* ---- Touches ---- */

/** « maj » : la touche est elle-même un modificateur, comme Maj. macOS l'annonce autrement. */
static BOOL touche(NSWindow *f, NSDictionary *d) {
  if (!f) return NO;
  BOOL bas = [d[@"bas"] boolValue], modificateur = [d[@"maj"] boolValue];
  unichar c = [d[@"car"] unsignedShortValue];
  NSString *texte = modificateur ? @"" : [NSString stringWithCharacters:&c length:1];
  NSEvent *e = [NSEvent keyEventWithType:modificateur ? NSEventTypeFlagsChanged : bas ? NSEventTypeKeyDown : NSEventTypeKeyUp
                                location:NSZeroPoint
                           modifierFlags:[d[@"mod"] unsignedLongValue]
                               timestamp:NSProcessInfo.processInfo.systemUptime
                            windowNumber:f.windowNumber
                                 context:nil
                              characters:texte
             charactersIgnoringModifiers:texte
                               isARepeat:NO
                                 keyCode:[d[@"code"] unsignedShortValue]];
  if (!e) return NO;
  [f sendEvent:e]; // directement à la fenêtre : rien ne passe par le clavier du système
  return YES;
}

/* ---- Son ---- */

static NSMutableSet<NSValue *> *sorties;
static Float32 niveau = 1;

static BOOL regler(AudioQueueRef sortie) {
  return AudioQueueSetParameter(sortie, kAudioQueueParam_Volume, niveau) == noErr;
}

static OSStatus demarrerSon(AudioQueueRef sortie, const AudioTimeStamp *quand) {
  @synchronized(sorties) {
    [sorties addObject:[NSValue valueWithPointer:sortie]];
    regler(sortie);
    dire(@{@"ev" : @"son"});
  }
  return AudioQueueStart(sortie, quand);
}
static OSStatus finirSon(AudioQueueRef sortie, Boolean toutDeSuite) {
  @synchronized(sorties) { [sorties removeObject:[NSValue valueWithPointer:sortie]]; }
  return AudioQueueDispose(sortie, toutDeSuite);
}
/** dyld donne nos fonctions à l'émulateur à la place de celles du système. */
#define REMPLACER(nouvelle, origine)                                                                         \
  __attribute__((used, section("__DATA,__interpose"))) static const void *const remplace_##nouvelle[2] = {    \
      (const void *)nouvelle, (const void *)origine}
REMPLACER(demarrerSon, AudioQueueStart);
REMPLACER(finirSon, AudioQueueDispose);

/**
 * Azahar affiche un avertissement, qui bloque tout, si ce n'est pas macOS (le programme 1) qui l'a lancé. Il
 * lui suffit de le croire.
 */
static pid_t parent(void) { return 1; }
REMPLACER(parent, getppid);

/* ---- Mémoire ---- */

enum { ZONES = 1, LIRE = 2, ECRIRE = 3 };
typedef struct { uint32_t quoi, taille; uint64_t adresse; } Demande;

/** Le noyau refuse une adresse absente au lieu d'arrêter le programme. */
static NSData *lire(uint64_t adresse, size_t taille) {
  if (!taille || taille > 64 << 20) return nil;
  NSMutableData *octets = [NSMutableData dataWithLength:taille];
  mach_vm_size_t lu = 0;
  kern_return_t refus = mach_vm_read_overwrite(mach_task_self(), adresse, taille, (mach_vm_address_t)octets.mutableBytes, &lu);
  return refus || lu != taille ? nil : octets;
}

/** Les zones de mémoire que l'émulateur peut lire et écrire, d'au moins « mini » octets. */
static NSData *zones(uint64_t mini) {
  NSMutableData *liste = [NSMutableData data];
  mach_vm_address_t base = 0;
  mach_vm_size_t taille = 0;
  for (;; base += taille) {
    vm_region_basic_info_data_64_t infos;
    mach_msg_type_number_t nombre = VM_REGION_BASIC_INFO_COUNT_64;
    mach_port_t objet;
    if (mach_vm_region(mach_task_self(), &base, &taille, VM_REGION_BASIC_INFO_64, (vm_region_info_t)&infos, &nombre, &objet))
      return liste;
    if ((infos.protection & (VM_PROT_READ | VM_PROT_WRITE)) != (VM_PROT_READ | VM_PROT_WRITE) || taille < mini) continue;
    uint64_t zone[2] = {base, taille};
    [liste appendBytes:zone length:sizeof zone];
  }
}

/** Les octets suivent la demande. Réponse : 0, ou -1 si le noyau refuse l'adresse. Faux si le dialogue est coupé. */
static BOOL recevoirEtEcrire(int s, Demande d) {
  if (!d.taille || d.taille > 64 << 20) return NO;
  NSMutableData *octets = [NSMutableData dataWithLength:d.taille];
  if (recv(s, octets.mutableBytes, d.taille, MSG_WAITALL) != (ssize_t)d.taille) return NO;
  kern_return_t refus = mach_vm_write(mach_task_self(), d.adresse, (vm_offset_t)octets.bytes, d.taille);
  int32_t reponse = refus ? -1 : 0;
  return write(s, &reponse, sizeof reponse) == sizeof reponse;
}

static BOOL toutEcrire(int s, const void *octets, size_t reste) {
  for (const char *place = octets; reste;) {
    ssize_t n = write(s, place, reste);
    if (n <= 0) return NO;
    place += n;
    reste -= n;
  }
  return YES;
}

/** Réponse : la taille (ou -1 si la lecture est refusée), puis les octets. */
static void repondreMemoire(int s) {
  Demande d;
  while (recv(s, &d, sizeof d, MSG_WAITALL) == sizeof d) @autoreleasepool {
      if (d.quoi == ECRIRE) {
        if (!recevoirEtEcrire(s, d)) break;
        continue;
      }
      NSData *octets = d.quoi == ZONES ? zones(d.taille) : d.quoi == LIRE ? lire(d.adresse, d.taille) : nil;
      int32_t taille = octets ? (int32_t)octets.length : -1;
      if (!toutEcrire(s, &taille, sizeof taille) || (octets && !toutEcrire(s, octets.bytes, octets.length))) break;
    }
  close(s);
}

static void servirMemoire(struct sockaddr_un place) {
  strlcat(place.sun_path, ".m", sizeof place.sun_path);
  int porte = socket(AF_UNIX, SOCK_STREAM, 0);
  if (bind(porte, (struct sockaddr *)&place, sizeof place) || listen(porte, 4)) return;
  [NSThread detachNewThreadWithBlock:^{
    for (int s; (s = accept(porte, NULL, NULL)) >= 0;) {
      int un = 1;
      setsockopt(s, SOL_SOCKET, SO_NOSIGPIPE, &un, sizeof un);
      [NSThread detachNewThreadWithBlock:^{ repondreMemoire(s); }];
    }
  }];
}

/* ---- Ordres ---- */

static id executer(NSString *quoi, NSDictionary *d) {
  NSWindow *f = fenetre(d[@"n"]);
  if ([quoi isEqual:@"poser"]) return @(poser(f, d));
  if ([quoi isEqual:@"voiler"]) {
    if (f) montrer(f, NO);
    return @(f != nil);
  }
  if ([quoi isEqual:@"touche"]) return @(touche(f, d));
  if ([quoi isEqual:@"activer"]) {
    [NSApp activate];
    [f makeKeyAndOrderFront:nil];
    return @(f != nil);
  }
  /** macOS ne donne le premier plan à un programme que si celui qui l'a le lui cède. */
  if ([quoi isEqual:@"ceder"]) {
    NSRunningApplication *autre = [NSRunningApplication runningApplicationWithProcessIdentifier:[d[@"pid"] intValue]];
    if (autre) [NSApp yieldActivationToApplication:autre];
    return @(autre != nil);
  }
  /** En plein écran, la barre des menus et le Dock s'effacent aussi quand c'est le jeu qui est devant. */
  if ([quoi isEqual:@"barres"]) {
    NSApp.presentationOptions = [d[@"cachees"] boolValue]
                                    ? NSApplicationPresentationAutoHideMenuBar | NSApplicationPresentationAutoHideDock
                                    : NSApplicationPresentationDefault;
    return @YES;
  }
  if ([quoi isEqual:@"volume"]) {
    @synchronized(sorties) {
      niveau = [d[@"niveau"] floatValue];
      int reglees = 0;
      for (NSValue *s in sorties) reglees += regler(s.pointerValue);
      return @(reglees);
    }
  }
  /** Comme Cmd + Q : l'émulateur écrit ses fichiers avant de partir. */
  if ([quoi isEqual:@"quitter"]) {
    dispatch_async(dispatch_get_main_queue(), ^{ [NSApp terminate:nil]; });
    return @YES;
  }
  return NSNull.null;
}

static void obeir(NSDictionary *d) {
  void (^rendre)(id) = ^(id valeur) { dire(@{@"id" : d[@"id"] ?: @0, @"valeur" : valeur}); };
  if ([d[@"quoi"] isEqual:@"photo"]) return photographier(d, rendre);
  dispatch_async(dispatch_get_main_queue(), ^{ rendre(executer(d[@"quoi"], d)); });
}

static void ecouter(void) {
  FILE *entree = fdopen(dup(prise), "r");
  char *ligne = NULL;
  size_t place = 0;
  for (ssize_t n; (n = getline(&ligne, &place, entree)) > 0;) @autoreleasepool {
      NSDictionary *d = [NSJSONSerialization JSONObjectWithData:[NSData dataWithBytes:ligne length:n] options:0 error:nil];
      if ([d isKindOfClass:NSDictionary.class]) obeir(d);
    }
  // Cartouche n'est plus là : l'émulateur se ferme proprement au lieu de rester seul.
  dispatch_async(dispatch_get_main_queue(), ^{ [NSApp terminate:nil]; });
}

__attribute__((constructor)) static void demarrer(void) {
  const char *chemin = getenv("CARTOUCHE_AGENT");
  if (!chemin) return;
  struct sockaddr_un place = {.sun_family = AF_UNIX};
  if (strlcpy(place.sun_path, chemin, sizeof place.sun_path) >= sizeof place.sun_path - 2) return;
  // Un programme lancé par l'émulateur n'a pas à recevoir l'agent.
  unsetenv("DYLD_INSERT_LIBRARIES");
  unsetenv("CARTOUCHE_AGENT");
  prise = socket(AF_UNIX, SOCK_STREAM, 0);
  if (connect(prise, (struct sockaddr *)&place, sizeof place)) return;
  int un = 1;
  setsockopt(prise, SOL_SOCKET, SO_NOSIGPIPE, &un, sizeof un);
  tenues = [NSMutableDictionary dictionary];
  trous = [NSMutableDictionary dictionary];
  sorties = [NSMutableSet set];
  servirMemoire(place);
  NSNotificationCenter *centre = NSNotificationCenter.defaultCenter;
  [centre addObserverForName:NSApplicationDidBecomeActiveNotification object:nil queue:nil usingBlock:^(NSNotification *x) {
    dispatch_block_t passer = ^{
      if (NSApp.active) dire(@{@"ev" : @"devant", @"dessous" : monter() ?: NSNull.null});
    };
    passer();
    // macOS finit de changer de programme un peu après : avant cela, l'ancien peut rester dessiné dessus.
    for (int ms = 60; ms <= 240; ms *= 2) dispatch_after(dispatch_time(DISPATCH_TIME_NOW, ms * NSEC_PER_MSEC), dispatch_get_main_queue(), passer);
  }];
  [centre addObserverForName:NSApplicationDidFinishLaunchingNotification object:nil queue:nil usingBlock:^(NSNotification *x) {
    surveillerFenetres();
  }];
  dire(@{@"ev" : @"charge"});
  [NSThread detachNewThreadWithBlock:^{ @autoreleasepool { ecouter(); } }];
}
