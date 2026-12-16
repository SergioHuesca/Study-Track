/**
 * The CCNA 200-301 v2.0 study plan (Jan – Jun 2027) as typed data.
 * Source: plan_maestro_de_estudio_ccna_enero_junio_2027.md (project files).
 * Content rules: docs/02-backlog-and-sprints.md, "Content rules".
 *
 * Jeremy's IT Lab "Day" numbers are taken from the plan as written (the plan lists Day 33
 * in weeks 4 and 10); ids embed them, so they are kept even if the playlist numbering differs.
 *
 * Item ids are stable: progress rows reference them. Never rename or remove an
 * id without recording it in docs/content-changes.md (a snapshot test enforces this).
 */
import type {
  ChecklistItem,
  Curriculum,
  Domain,
  DomainId,
  PlanWeek,
} from "./schema";

export const domains: Domain[] = [
  {
    id: 1,
    name: "Infraestructura de Red y Conectividad",
    shortName: "Infraestructura",
    weight: 25,
  },
  {
    id: 2,
    name: "Conmutación (Switching) y Acceso a la Red",
    shortName: "Conmutación",
    weight: 25,
  },
  {
    id: 3,
    name: "Enrutamiento IP (IP Routing)",
    shortName: "Enrutamiento",
    weight: 20,
  },
  {
    id: 4,
    name: "Servicios de Red y Seguridad",
    shortName: "Servicios y Seguridad",
    weight: 20,
  },
  {
    id: 5,
    name: "Inteligencia Artificial, Operaciones y Gestión de Red",
    shortName: "IA y Operaciones",
    weight: 10,
  },
];

const pad = (n: number) => String(n).padStart(2, "0");

/** Builds the items of one week with consistent ids. */
function itemsFor(week: number) {
  const w = `w${pad(week)}`;
  return {
    setup: (slug: string, title: string): ChecklistItem => ({
      id: `${w}-setup-${slug}`,
      kind: "setup",
      title,
    }),
    video: (day: number, title: string, domainId: DomainId): ChecklistItem => ({
      id: `${w}-video-day${pad(day)}`,
      kind: "video",
      title: `Jeremy's IT Lab — Day ${day}: ${title}`,
      lang: "en",
      domainId,
    }),
    videoExtra: (
      slug: string,
      title: string,
      domainId: DomainId,
    ): ChecklistItem => ({
      id: `${w}-video-${slug}`,
      kind: "video",
      title,
      domainId,
    }),
    reading: (
      slug: string,
      title: string,
      domainId: DomainId,
    ): ChecklistItem => ({
      id: `${w}-reading-${slug}`,
      kind: "reading",
      title,
      domainId,
    }),
    practice: (
      slug: string,
      title: string,
      domainId: DomainId,
    ): ChecklistItem => ({
      id: `${w}-practice-${slug}`,
      kind: "practice",
      title,
      domainId,
    }),
    activity: (slug: string, title: string): ChecklistItem => ({
      id: `${w}-activity-${slug}`,
      kind: "activity",
      title,
    }),
    /** Recurring Block 3 items from the weekly method. */
    recurring: (ankiDomain: DomainId): ChecklistItem[] => [
      {
        id: `${w}-subnetting`,
        kind: "subnetting",
        title: "Práctica de subnetting (15 min, sin calculadora)",
        domainId: 1,
      },
      {
        id: `${w}-anki`,
        kind: "anki",
        title:
          "Importar los mazos Anki de la semana y repasar tarjetas pendientes",
        domainId: ankiDomain,
      },
    ],
  };
}

function study(
  number: number,
  title: string,
  build: (i: ReturnType<typeof itemsFor>) => ChecklistItem[],
): PlanWeek {
  return { number, title, category: "study", items: build(itemsFor(number)) };
}

function integration(
  number: number,
  title: string,
  build: (i: ReturnType<typeof itemsFor>) => ChecklistItem[],
  goalMinutes?: number,
): PlanWeek {
  return {
    number,
    title,
    category: "integration",
    ...(goalMinutes ? { goalMinutes } : {}),
    items: build(itemsFor(number)),
  };
}

export const weeks: PlanWeek[] = [
  {
    number: 0,
    title: "Preparación: registro, descargas e instalación",
    category: "setup",
    items: (() => {
      const i = itemsFor(0);
      return [
        i.setup(
          "netacad-account",
          "Crear cuenta en Cisco Networking Academy (netacad.com)",
        ),
        i.setup(
          "netacad-enroll",
          "Inscribirse en el Network Technician Career Path (Self-Paced)",
        ),
        i.setup(
          "packet-tracer",
          "Descargar e instalar Cisco Packet Tracer 8.2.2+ e iniciar sesión",
        ),
        i.setup(
          "jeremy-playlist",
          "Guardar la lista de reproducción de Jeremy's IT Lab (CCNA 200-301)",
        ),
        i.setup(
          "jeremy-files",
          "Descargar los laboratorios .pkt y mazos Anki .apkg de Jeremy's IT Lab",
        ),
        i.setup(
          "anki",
          "Instalar Anki (y opcionalmente crear cuenta en AnkiWeb)",
        ),
        i.setup(
          "cisco-u",
          "Entrar a Cisco U. y ubicar las rutas gratuitas de automatización e IA",
        ),
      ];
    })(),
  },

  // MES 1: ENERO — Fundamentos y Direccionamiento IP
  study(1, "Modelos de Red, Capa Física y CLI Básica", (i) => [
    i.video(1, "Network Devices", 1),
    i.video(2, "Interfaces & Cables", 1),
    i.video(3, "OSI & TCP/IP Models", 1),
    i.video(4, "Intro to the CLI", 1),
    i.reading("netacad-nb-m1-4", "NetAcad: Networking Basics (Módulos 1–4)", 1),
    i.practice(
      "hostname-passwords",
      "Configurar hostname y contraseñas de consola/enable",
      1,
    ),
    i.practice("password-encryption", "Activar service password-encryption", 1),
    i.practice("banner-motd", "Configurar banner MOTD", 1),
    i.practice(
      "interface-errors",
      "Diagnosticar errores de interfaz (duplex, speed, colisiones)",
      1,
    ),
    ...i.recurring(1),
  ]),
  study(2, "Ethernet, Conmutación Básica y Virtualización", (i) => [
    i.video(5, "Ethernet LAN Switching Part 1", 2),
    i.video(6, "Ethernet LAN Switching Part 2", 2),
    i.videoExtra(
      "virtualization",
      "Repaso: hipervisores, VMs y contenedores",
      1,
    ),
    i.reading("netacad-nb-m5-7", "NetAcad: Networking Basics (Módulos 5–7)", 2),
    i.practice(
      "mac-table",
      "Analizar la tabla de direcciones MAC (show mac address-table)",
      2,
    ),
    i.practice(
      "ethernet-arp-sim",
      "Analizar tramas Ethernet y tráfico ARP en modo simulación",
      2,
    ),
    ...i.recurring(2),
  ]),
  study(3, "Direccionamiento IPv4, Subnetting y VLSM", (i) => [
    i.video(7, "IPv4 Addressing", 1),
    i.video(8, "Subnetting Part 1", 1),
    i.video(9, "Subnetting Part 2", 1),
    i.reading(
      "netacad-nab-m1-3",
      "NetAcad: Network Addressing and Basic Troubleshooting (Módulos 1–3)",
      1,
    ),
    i.practice(
      "ipv4-interfaces",
      "Asignar direcciones IPv4 en interfaces de routers y hosts",
      1,
    ),
    i.practice(
      "vlsm-design",
      "Diseñar un esquema VLSM para una empresa con 5 sucursales",
      1,
    ),
    ...i.recurring(1),
  ]),
  study(4, "Direccionamiento IPv6 y Diagnóstico de Clientes", (i) => [
    i.video(31, "IPv6 Part 1", 1),
    i.video(32, "IPv6 Part 2", 1),
    i.video(33, "IPv6 Part 3", 1),
    i.reading(
      "netacad-nab-m4-6",
      "NetAcad: Network Addressing and Basic Troubleshooting (Módulos 4–6)",
      1,
    ),
    i.practice(
      "ipv6-addresses",
      "Configurar IPv6 Global Unicast, Link-Local y EUI-64 en routers",
      1,
    ),
    i.practice(
      "ping-traceroute",
      "Verificar conectividad con ping y traceroute en IPv4 e IPv6",
      1,
    ),
    ...i.recurring(1),
  ]),

  // MES 2: FEBRERO — Conmutación / Switching
  study(5, "VLANs y Enlaces Troncales (802.1Q)", (i) => [
    i.video(16, "VLANs Part 1", 2),
    i.video(17, "VLANs Part 2", 2),
    i.reading(
      "netacad-vlans",
      "NetAcad: Networking Devices and Initial Configuration (VLANs)",
      2,
    ),
    i.practice("create-vlans", "Crear VLANs de Datos, Voz y Gestión", 2),
    i.practice("access-ports", "Asignar puertos de acceso", 2),
    i.practice("trunks", "Configurar enlaces troncales 802.1Q", 2),
    i.practice("native-vlan", "Cambiar la Native VLAN por seguridad", 2),
    ...i.recurring(2),
  ]),
  study(6, "Inter-VLAN Routing y Protocolos de Descubrimiento", (i) => [
    i.video(18, "VLANs Part 3 - Inter-VLAN Routing", 2),
    i.video(23, "CDP & LLDP", 2),
    i.reading(
      "netacad-inter-vlan",
      "NetAcad: Networking Devices and Initial Configuration (Routing entre VLANs)",
      2,
    ),
    i.practice(
      "router-on-a-stick",
      "Configurar Router-on-a-Stick (subinterfaces)",
      2,
    ),
    i.practice("svi", "Configurar enrutamiento con switch Capa 3 (SVI)", 2),
    i.practice(
      "cdp-lldp-map",
      "Mapear una topología desconocida con CDP y LLDP",
      2,
    ),
    ...i.recurring(2),
  ]),
  study(7, "Spanning Tree Protocol (STP y Rapid PVST+)", (i) => [
    i.video(20, "Spanning Tree Protocol Part 1", 2),
    i.video(21, "Spanning Tree Protocol Part 2", 2),
    i.video(22, "Rapid STP", 2),
    i.reading("netacad-stp", "NetAcad: material complementario de STP", 2),
    i.practice(
      "stp-roles",
      "Topología redundante de 3 switches: identificar Root Bridge y roles de puerto",
      2,
    ),
    i.practice(
      "stp-root-priority",
      "Forzar Root Bridge primario y secundario",
      2,
    ),
    i.practice("stp-guards", "Habilitar PortFast, BPDU Guard y Root Guard", 2),
    ...i.recurring(2),
  ]),
  study(8, "Agregación de Enlaces (EtherChannel / LACP)", (i) => [
    i.video(24, "EtherChannel", 2),
    i.reading(
      "netacad-etherchannel",
      "NetAcad: material de agregación de enlaces",
      2,
    ),
    i.practice(
      "lacp-l2-l3",
      "Agrupar enlaces en un Port-Channel con LACP (Capa 2 y Capa 3)",
      2,
    ),
    i.practice(
      "lacp-load-balance",
      "Verificar el balanceo de carga del EtherChannel",
      2,
    ),
    ...i.recurring(2),
  ]),

  // MES 3: MARZO — Enrutamiento IP / Routing
  study(9, "Tabla de Enrutamiento y Rutas Estáticas IPv4", (i) => [
    i.video(11, "Routing Fundamentals", 3),
    i.video(12, "Static Routing Part 1", 3),
    i.video(13, "Static Routing Part 2", 3),
    i.reading(
      "netacad-routing",
      "NetAcad: Networking Devices and Initial Configuration (Routing)",
      3,
    ),
    i.practice(
      "static-routes",
      "Configurar rutas estáticas de red y de host",
      3,
    ),
    i.practice(
      "default-route",
      "Configurar una ruta por defecto (0.0.0.0/0)",
      3,
    ),
    i.practice(
      "floating-routes",
      "Configurar rutas estáticas flotantes (Distancia Administrativa)",
      3,
    ),
    ...i.recurring(3),
  ]),
  study(10, "Enrutamiento Estático IPv6 y Enrutamiento Dinámico", (i) => [
    i.video(25, "Dynamic Routing", 3),
    i.video(33, "IPv6 Static Routing", 3),
    i.reading(
      "netacad-ipv6-routing",
      "NetAcad: Network Addressing and Basic Troubleshooting (Enrutamiento IPv6)",
      3,
    ),
    i.practice(
      "ipv6-static",
      "Configurar enrutamiento estático completo en IPv6",
      3,
    ),
    i.practice(
      "longest-prefix",
      "Analizar Longest Prefix Match en la tabla de rutas",
      3,
    ),
    ...i.recurring(3),
  ]),
  study(11, "OSPF (OSPFv2 y OSPFv3) — Parte 1", (i) => [
    i.video(26, "OSPF Part 1", 3),
    i.video(27, "OSPF Part 2", 3),
    i.reading("netacad-ospf", "NetAcad: guías de OSPF área única", 3),
    i.practice(
      "ospf-area0",
      "Configurar OSPFv2 área 0 en una red de 4 routers",
      3,
    ),
    i.practice(
      "ospf-rid-passive",
      "Configurar Router ID e interfaces pasivas",
      3,
    ),
    i.practice("ospf-neighbors", "Verificar estados de vecindad (FULL)", 3),
    ...i.recurring(3),
  ]),
  study(
    12,
    "OSPF — Parte 2 y Redundancia de Primer Salto (HSRP / VRRP)",
    (i) => [
      i.video(28, "OSPF Part 3", 3),
      i.video(34, "First Hop Redundancy Protocols - HSRP", 3),
      i.reading("netacad-fhrp", "NetAcad: guías de FHRP", 3),
      i.practice(
        "ospf-dr-bdr",
        "Manipular prioridades OSPF para controlar la elección de DR/BDR",
        3,
      ),
      i.practice("ospf-ref-bw", "Ajustar el ancho de banda de referencia", 3),
      i.practice(
        "hsrp-failover",
        "Configurar HSRP entre dos routers y simular la caída de uno",
        3,
      ),
      ...i.recurring(3),
    ],
  ),

  // MES 4: ABRIL — Servicios IP y Seguridad de Red
  study(13, "DHCPv4 (Servidor/Relay) y DNS", (i) => [
    i.video(38, "DNS", 4),
    i.video(39, "DHCP", 4),
    i.reading(
      "netacad-ip-services",
      "NetAcad: Network Support and Security (servicios IP)",
      4,
    ),
    i.practice(
      "dhcp-relay",
      "Router como servidor DHCP para múltiples VLANs con ip helper-address",
      4,
    ),
    i.practice("dns-diagnose", "Diagnosticar consultas DNS", 4),
    ...i.recurring(4),
  ]),
  study(14, "NAT y PAT", (i) => [
    i.video(44, "NAT Part 1", 4),
    i.video(45, "NAT Part 2", 4),
    i.reading("netacad-nat", "NetAcad: Network Support and Security (NAT)", 4),
    i.practice(
      "static-nat",
      "Configurar NAT estático para publicar un servidor interno",
      4,
    ),
    i.practice("dynamic-nat", "Configurar NAT dinámico", 4),
    i.practice("pat", "Configurar PAT (NAT Overload) para toda la red", 4),
    ...i.recurring(4),
  ]),
  study(15, "Listas de Control de Acceso (ACLs) y VPNs", (i) => [
    i.video(35, "Standard ACLs", 4),
    i.video(36, "Extended ACLs", 4),
    i.video(52, "VPNs", 4),
    i.reading(
      "netacad-acl-vpn",
      "NetAcad: Network Support and Security (ACLs y VPN)",
      4,
    ),
    i.practice(
      "named-acls",
      "Diseñar y aplicar ACLs estándar y extendidas nombradas entre departamentos",
      4,
    ),
    i.practice(
      "ssh-acl",
      "Restringir el acceso administrativo por SSH con ACLs",
      4,
    ),
    ...i.recurring(4),
  ]),
  study(16, "Seguridad de Capa 2, AAA y Gestión Segura (SFTP/SCP)", (i) => [
    i.video(48, "Port Security", 4),
    i.video(49, "DHCP Snooping", 4),
    i.video(50, "Dynamic ARP Inspection", 4),
    i.video(51, "AAA / TACACS+ / RADIUS", 4),
    i.reading(
      "netacad-l2-security",
      "NetAcad: Network Support and Security (seguridad en switches y AAA)",
      4,
    ),
    i.practice(
      "port-security",
      "Asegurar puertos con Port Security (shutdown y restrict)",
      4,
    ),
    i.practice(
      "dhcp-snooping-dai",
      "Activar DHCP Snooping y DAI contra ataques Man-in-the-Middle",
      4,
    ),
    i.practice("aaa-ssh", "Configurar autenticación local/AAA con SSHv2", 4),
    ...i.recurring(4),
  ]),

  // MES 5: MAYO — Wi-Fi, Diagnóstico, Automatización e IA
  study(17, "Redes Inalámbricas Empresariales (WLAN)", (i) => [
    i.video(55, "Wireless Fundamentals", 1),
    i.video(56, "Wireless Architectures", 2),
    i.video(57, "Wireless Security", 4),
    i.video(58, "Wireless Configuration", 2),
    i.reading("netacad-wireless", "NetAcad: guías de redes inalámbricas", 1),
    i.practice(
      "wlc-lap",
      "Desplegar un WLC y conectar LAPs mediante CAPWAP",
      2,
    ),
    i.practice(
      "wpa-enterprise",
      "Configurar SSIDs con WPA2/WPA3 Enterprise",
      4,
    ),
    ...i.recurring(1),
  ]),
  study(
    18,
    "Monitoreo (Syslog, SNMP, NTP) y Metodología de Diagnóstico",
    (i) => [
      i.video(40, "NTP", 4),
      i.video(41, "Syslog", 4),
      i.video(42, "SNMP", 4),
      i.reading(
        "netacad-monitoring",
        "NetAcad: Network Support and Security (monitoreo y troubleshooting)",
        4,
      ),
      i.practice("ntp", "Sincronizar relojes de red con NTP", 4),
      i.practice(
        "syslog",
        "Centralizar registros en un servidor Syslog y revisar severidades (0–7)",
        4,
      ),
      i.practice(
        "troubleshooting",
        "Resolución sistemática de fallos (show logs, ping extendido)",
        4,
      ),
      ...i.recurring(4),
    ],
  ),
  study(19, "Automatización de Redes, SDN, APIs REST, JSON y Ansible", (i) => [
    i.video(60, "Intro to Network Automation", 5),
    i.video(61, "JSON/XML/YAML", 5),
    i.video(62, "REST APIs", 5),
    i.video(63, "Ansible/Puppet/Chef", 5),
    i.reading(
      "cisco-u-automation",
      "Cisco U.: rutas gratuitas de Network Automation y Ansible",
      5,
    ),
    i.practice("json", "Leer e interpretar estructuras JSON", 5),
    i.practice(
      "ansible-playbooks",
      "Analizar playbooks básicos de Ansible para Cisco IOS",
      5,
    ),
    i.practice("sdn", "Comparar arquitecturas SDN basadas en controlador", 5),
    ...i.recurring(5),
  ]),
  study(
    20,
    "Inteligencia Artificial en Operaciones de Red (Novedad v2.0)",
    (i) => [
      i.videoExtra(
        "ai-updates",
        "Jeremy's IT Lab: videos de actualización v2.0 sobre IA en NetOps",
        5,
      ),
      i.reading(
        "cisco-u-ai",
        "Cisco U.: módulos de IA generativa y agentic AI en operaciones de red",
        5,
      ),
      i.practice(
        "prompt-design",
        "Diseño estructurado de prompts para diagnóstico de red",
        5,
      ),
      i.practice(
        "log-classification",
        "Clasificar registros Syslog y configuraciones con IA",
        5,
      ),
      i.practice(
        "structured-output",
        "Validar salidas estructuradas (rol, contexto, instrucciones, formato)",
        5,
      ),
      ...i.recurring(5),
    ],
  ),

  // MES 6: JUNIO — Integración, Simulacros y Certificación
  integration(
    21,
    "Mega-Laboratorio Integrador — Parte 1 (Capa 2 y Capa 3)",
    (i) => [
      i.activity(
        "hq-switching",
        "Desde cero, red de 2 sedes. Sede central (2 distribución + 2 acceso): VLANs, troncales 802.1Q, Rapid PVST+ y EtherChannel LACP",
      ),
      i.activity(
        "l2-security",
        "Seguridad Capa 2: Port Security, DHCP Snooping y DAI",
      ),
      i.activity(
        "routing",
        "Enrutamiento: OSPF multi-router, rutas flotantes y HSRP",
      ),
    ],
  ),
  integration(
    22,
    "Mega-Laboratorio Integrador — Parte 2 (Servicios, Seguridad y Wi-Fi)",
    (i) => [
      i.activity(
        "services",
        "DHCP centralizado con Relay, DNS, Syslog/NTP y salida a internet con PAT",
      ),
      i.activity(
        "acls",
        "ACLs extendidas para segmentar el tráfico entre sedes",
      ),
      i.activity("wifi", "Desplegar la red Wi-Fi con WLC"),
      i.activity(
        "document-verify",
        "Documentar la red y verificar conectividad completa de cada host",
      ),
    ],
  ),
  integration(23, "Simulacros de Examen Bajo Cronómetro", (i) => [
    i.activity(
      "mock-1",
      "Simulacro de examen completo #1 (120 min, sin apuntes)",
    ),
    i.activity(
      "mock-2",
      "Simulacro de examen completo #2 (120 min, sin apuntes)",
    ),
    i.activity(
      "review-misses",
      "Analizar cada pregunta fallada y repasar temas débiles en Anki y Packet Tracer",
    ),
  ]),
  integration(
    24,
    "Repaso Final y Examen Oficial CCNA (200-301)",
    (i) => [
      i.activity(
        "light-review",
        "Días 1–3: repaso ligero de Anki y comandos show clave (sin temas nuevos)",
      ),
      i.activity(
        "book-exam",
        "Agendar el examen en Pearson VUE (centro o OnVUE)",
      ),
      i.activity("take-exam", "Presentar el examen oficial CCNA 200-301"),
    ],
    120,
  ),
];

export const curriculum: Curriculum = { domains, weeks };
