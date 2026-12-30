// Written by scripts/generate.ts: do not edit.
import { type Rest, segment } from "./rest.js";

export class ApiKey {
  constructor(protected readonly rest: Rest) {}

  /** Ver la clave que estás usando. */
  get(): Promise<any> {
    return this.rest.request("GET", "/client/api-keys/self");
  }

  /** Anular la clave que estás usando. */
  revoke(): Promise<any> {
    return this.rest.request("DELETE", "/client/api-keys/self");
  }
}

export class Account {
  constructor(protected readonly rest: Rest) {}

  /** Ver tu usuario. Permission: `account.read`. */
  me(): Promise<{ id: string; name: string; email: string; emailVerified: boolean; avatar: string | null; language: string | null; coins: string; creditUsd: string; roleId: string; twoFactor: boolean; banned: boolean; banReason: string | null; banExpires: any | null; suspended: boolean; suspendReason: string | null; passwordResetRequired: boolean; notice: string | null; createdAt: any; updatedAt: any; permissions: string[]; staffLocked: boolean; roleRequires2FA: boolean; impersonation: { adminName: string | null } | null }> {
    return this.rest.request("GET", "/client/me");
  }

  /** Ver los datos de tu cuenta y tu perfil. Permission: `account.read`. */
  get(): Promise<any> {
    return this.rest.request("GET", "/client/account");
  }

  /** Cambiar nombre, idioma o correo. Permission: `account.write`. */
  update(body?: { name?: string; email?: string; language?: string; currentPassword?: string; code?: string }): Promise<any> {
    return this.rest.request("PATCH", "/client/account", { body });
  }

  /** Cambiar la foto de perfil. Permission: `account.write`. */
  setAvatar(body: { content: string }): Promise<any> {
    return this.rest.request("POST", "/client/account/avatar", { body });
  }

  /** Quitar la foto de perfil. Permission: `account.write`. */
  deleteAvatar(): Promise<any> {
    return this.rest.request("DELETE", "/client/account/avatar");
  }

  /** Cambiar la biografía y las redes. Permission: `account.write`. */
  updateProfile(body?: { bio?: string; birthday?: string; showBirthday?: boolean; socialLinks?: { youtube?: string; instagram?: string; tiktok?: string; x?: string } }): Promise<void> {
    return this.rest.request("PATCH", "/client/account/profile-social", { body });
  }

  /** Ver tus insignias. Permission: `account.read`. */
  badges(): Promise<{ badges: any[]; locked: any[] }> {
    return this.rest.request("GET", "/client/account/badges");
  }

  /** Ver qué verificaciones te faltan. Permission: `account.read`. */
  verification(): Promise<any> {
    return this.rest.request("GET", "/client/account/verification");
  }

  /** Volver a comprobar si estás en el Discord. Permission: `account.write`. */
  verifyGuild(): Promise<any> {
    return this.rest.request("POST", "/client/account/verification/guild");
  }

  /** Reenviar el correo de verificación. Permission: `account.write`. */
  resendEmail(body?: { locale?: string }): Promise<any> {
    return this.rest.request("POST", "/client/account/verification/email", { body });
  }

  /** Ver tu código de invitación y a quién trajo. Permission: `account.read`. */
  referrals(): Promise<{ enabled: boolean; percent: number; signupReward: number; referralCode: string; link: string; referred: number; earned: number }> {
    return this.rest.request("GET", "/client/referrals");
  }

  /** Usar el código de quien te invitó. Permission: `account.write`. */
  claimReferral(body: { code: string }): Promise<{ attached: boolean }> {
    return this.rest.request("POST", "/client/referrals/claim", { body });
  }

  /** Listar tus tickets de soporte. Permission: `account.read`. */
  tickets(): Promise<{ tickets: ({ id: string; percent: number; scope: string; singleUse: boolean; source: string; expiresAt: any | null })[] }> {
    return this.rest.request("GET", "/client/tickets");
  }
}

export class Notifications {
  constructor(protected readonly rest: Rest) {}

  /** Listar notificaciones. Permission: `account.read`. */
  list(query?: { page?: number; limit?: number }): Promise<{ items: ({ id: string; type: string; title: string; body: string | null; link: string | null; readAt: any | null; createdAt: any; translations: any })[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean }; unread: number }> {
    return this.rest.request("GET", "/client/notifications", { query });
  }

  /** Contar las notificaciones sin leer. Permission: `account.read`. */
  unreadCount(): Promise<{ count: number }> {
    return this.rest.request("GET", "/client/notifications/unread-count");
  }

  /** Marcar notificaciones como leídas. Permission: `account.write`. */
  markRead(body?: { ids?: string[] }): Promise<{ unread: number }> {
    return this.rest.request("POST", "/client/notifications/read", { body });
  }
}

export class Servers {
  constructor(protected readonly rest: Rest) {}

  /** Listar tus servidores. Permission: `servers.read`. */
  list(query?: { page?: number; limit?: number; category?: string; q?: string; sort?: string }): Promise<{ servers: any[]; wallet: any; ownedTotal: number; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", "/client/servers", { query });
  }

  /** Crear un servidor. Permission: `billing.write`. */
  create(body: { productId: string; cycleId: string; nodeId: string; eggId: string; name: string; extraPorts?: number; extraPortIds?: string[] }): Promise<{ id: string }> {
    return this.rest.request("POST", "/client/servers", { body });
  }

  /** Ver un servidor. Permission: `servers.read`. */
  get(id: string): Promise<{ server: any }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}`);
  }

  /** Eliminar un servidor. Permission: `servers.manage`. */
  delete(id: string): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}`);
  }

  /** Ver si está encendido. Permission: `servers.read`. */
  status(id: string): Promise<any> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/status`);
  }

  /** Encender, apagar o reiniciar. Permission: `servers.power`. */
  power(id: string, body: { action: "start" | "stop" | "restart" | "kill" }): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/power`, { body });
  }

  /** Mandar un comando a la consola. Permission: `servers.power`. */
  command(id: string, body: { command: string }): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/execute`, { body });
  }

  /** Ver las variables de arranque. Permission: `servers.read`. */
  startup(id: string): Promise<{ startup: { command: string; dockerImages: { name: string; image: string }[]; currentDockerImage: string; variables: { id: string; variableId: string; name: string; description: string; envVariable: string; value: string; secret: boolean; hasValue?: boolean; defaultValue: string; userViewable: boolean; userEditable: boolean; rules: string }[] } }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/startup`);
  }

  /** Cambiar variables de arranque o la imagen. Permission: `servers.manage`. */
  updateStartup(id: string, body: { dockerImage?: string; variables: { variableId: string; value: string }[] }): Promise<void> {
    return this.rest.request("PUT", `/client/servers/${segment(id)}/startup`, { body });
  }

  /** Ver el valor de una variable secreta. Permission: `servers.manage`. */
  revealVariable(id: string, body: { variableId: string }): Promise<{ value: string }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/startup/reveal`, { body });
  }

  /** Cambiar el nombre. Permission: `servers.manage`. */
  update(id: string, body?: { name?: string }): Promise<void> {
    return this.rest.request("PATCH", `/client/servers/${segment(id)}/settings`, { body });
  }

  /** Generar otra contraseña de SFTP. Permission: `servers.manage`. */
  rotateSftpPassword(id: string): Promise<{ sftpPassword: string }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/settings/rotate-sftp`);
  }

  /** Reinstalar. Permission: `servers.manage`. */
  reinstall(id: string): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/reinstall`);
  }

  /** Ver el egg y a cuáles puedes cambiar. Permission: `servers.read`. */
  egg(id: string): Promise<{ egg: { id: string; name: string } | null; eggs: ({ id: string; name: string; description: string | null })[]; perWeek: number; left: number; nextAt: string | null; busy: string | null; request: { id: string; eggId: string; eggName: string; note: string | null; status: string; adminNote: string | null; createdAt: string; resolvedAt: string | null } | null }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/egg`);
  }

  /** Cambiar el egg. Permission: `servers.manage`. */
  changeEgg(id: string, body: { eggId: string }): Promise<{ installing: boolean }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/egg`, { body });
  }

  /** Pedir un cambio de egg al equipo. Permission: `servers.manage`. */
  requestEgg(id: string, body: { eggId: string; note?: string }): Promise<{ id: string }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/egg/request`, { body });
  }

  /** Cancelar la solicitud de cambio de egg. Permission: `servers.manage`. */
  cancelEggRequest(id: string): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}/egg/request`);
  }

  /** Ver el historial de acciones. Permission: `servers.read`. */
  activity(id: string, query?: { page?: number; limit?: number }): Promise<{ activity: ({ id: string; userName: string | null; action: string; detail: string | null; createdAt: string })[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/activity`, { query });
  }

  /** Ver el plan actual y a cuáles puedes cambiar. Permission: `servers.read`. */
  plan(id: string): Promise<{ currentCycleId: string | null; balance: number; plans: ({ id: string; name: string; description: string | null; cycles: ({ id: string; name: string | null; ram: number; cpu: number; disk: number; price: string; minCoins: string | null; portsLimit: number; cycleLength: number; cycleType: string; chargeEvery: string; blocked: string | null })[] })[] }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/plan`);
  }

  /** Cambiar de plan. Permission: `billing.write`. */
  changePlan(id: string, body: { cycleId: string }): Promise<{ charged: number; balance: number; needsRestart: boolean }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/plan`, { body });
  }

  /** Ver a qué nodos puedes pedir el traslado. Permission: `servers.read`. */
  moveOptions(id: string): Promise<{ node: { id: string; name: string; proxyEnabled: boolean }; moving: boolean; targets: { id: string; name: string; proxyEnabled: boolean; full: boolean }[]; request: { id: string; targetNodeId: string; targetNodeName: string; note: string | null; status: string; adminNote: string | null; createdAt: string; resolvedAt: string | null } | null }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/move`);
  }

  /** Pedir el traslado a otro nodo. Permission: `servers.manage`. */
  requestMove(id: string, body: { nodeId: string; note?: string }): Promise<{ id: string }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/move`, { body });
  }

  /** Cancelar la solicitud de traslado. Permission: `servers.manage`. */
  cancelMove(id: string): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}/move`);
  }

  /** Listar los planes de servidor. Permission: `billing.read`. */
  products(): Promise<{ products: any[] }> {
    return this.rest.request("GET", "/client/store/products");
  }
}

export class Network {
  constructor(protected readonly rest: Rest) {}

  /** Listar los puertos libres de un nodo. Permission: `servers.read`. */
  nodePorts(id: string): Promise<{ available: number; ports: { id: string; port: number; cost: number }[] }> {
    return this.rest.request("GET", `/client/nodes/${segment(id)}/ports`);
  }

  /** Ver puertos, límites de tráfico y si se llega a tu programa. Permission: `servers.read`. */
  get(id: string): Promise<{ networkSettings: { maxConnections?: number; maxRequestsPerSecond?: number; allowedIps?: string[]; blockedIps?: string[] }; limits: { maxConnections: number | null; maxRequestsPerSecond: number | null }; exit: boolean; host: string | null; status: { state: string; port: number | null }; listening: { port: number; protocol: string; local: boolean }[]; allocations: ({ id: string; port: number; isPrimary: boolean; open: boolean | null; listening: boolean | null })[]; extraPorts: { limit: number; left: number; price: number | null } }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/network`);
  }

  /** Cambiar los límites de tráfico. Permission: `servers.manage`. */
  update(id: string, body: { settings: { maxConnections?: number; maxRequestsPerSecond?: number; allowedIps?: string[]; blockedIps?: string[] } }): Promise<{ applied: boolean }> {
    return this.rest.request("PUT", `/client/servers/${segment(id)}/network`, { body });
  }

  /** Añadir un puerto. Permission: `billing.write`. */
  addPort(id: string): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/network/allocations`);
  }

  /** Quitar un puerto. Permission: `servers.manage`. */
  removePort(id: string, portId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}/network/allocations/${segment(portId)}`);
  }
}

export class Files {
  constructor(protected readonly rest: Rest) {}

  /** Listar una carpeta. Permission: `servers.files`. */
  list(id: string, query?: { path?: string }): Promise<{ files: any[] }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/files/list`, { query });
  }

  /** Leer un archivo de texto. Permission: `servers.files`. */
  read(id: string, query: { path: string }): Promise<{ content: string }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/files/contents`, { query });
  }

  /** Escribir un archivo de texto. Permission: `servers.files`. `content` is plain text. */
  write(id: string, body: { path: string; content: string }): Promise<void> {
    return this.rest.request("PUT", `/client/servers/${segment(id)}/files/contents`, { body });
  }

  /** Descargar un archivo. Permission: `servers.files`. */
  download(id: string, query: { path: string }): Promise<{ filename: string; content: string }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/files/download`, { query });
  }

  /** Subir un archivo. Permission: `servers.files`. `content` is base64. */
  upload(id: string, body: { path: string; content: string }): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/files/upload`, { body });
  }

  /** Crear una carpeta. Permission: `servers.files`. */
  createFolder(id: string, body: { path: string }): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/files/folder`, { body });
  }

  /** Renombrar. Permission: `servers.files`. */
  rename(id: string, body: { from: string; to: string }): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/files/rename`, { body });
  }

  /** Mover a otra carpeta. Permission: `servers.files`. */
  move(id: string, body: { from: string; to: string }): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/files/move`, { body });
  }

  /** Duplicar en la misma carpeta. Permission: `servers.files`. */
  copy(id: string, body: { location: string }): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/files/copy`, { body });
  }

  /** Borrar un archivo o una carpeta. Permission: `servers.files`. */
  delete(id: string, query: { path: string }): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}/files/delete`, { query });
  }

  /** Comprimir. Permission: `servers.files`. */
  zip(id: string, body: { paths: string[]; output: string }): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/files/zip`, { body });
  }

  /** Descomprimir. Permission: `servers.files`. */
  unzip(id: string, body: { path: string; output: string }): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/files/unzip`, { body });
  }
}

export class Backups {
  constructor(protected readonly rest: Rest) {}

  /** Listar copias. Permission: `servers.read`. */
  list(id: string, query?: { page?: number; limit?: number }): Promise<{ backups: { id: string; name: string; size: number; completed: boolean; createdAt: string }[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/backups`, { query });
  }

  /** Crear una copia. Permission: `servers.manage`. */
  create(id: string, body?: { name?: string }): Promise<{ id: string; name: string; size: number }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/backups`, { body });
  }

  /** Descargar una copia. Permission: `servers.files`. */
  download(id: string, backupId: string): Promise<{ filename: string; content?: string; url?: string }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/backups/${segment(backupId)}/download`);
  }

  /** Restaurar una copia. Permission: `servers.manage`. */
  restore(id: string, backupId: string): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/backups/${segment(backupId)}/restore`);
  }

  /** Borrar una copia. Permission: `servers.manage`. */
  delete(id: string, backupId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}/backups/${segment(backupId)}`);
  }
}

export class Schedules {
  constructor(protected readonly rest: Rest) {}

  /** Listar tareas. Permission: `servers.read`. */
  list(id: string, query?: { page?: number; limit?: number }): Promise<{ schedules: ({ id: string; name: string; minute: string; hour: string; dayOfMonth: string; month: string; dayOfWeek: string; active: boolean; onlyWhenOnline: boolean; lastRunAt: any | null; nextRunAt: any | null; tasks: ({ id: string; sequenceId: number; action: string; payload: string | null; timeOffset: number; continueOnFailure: boolean })[] })[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/schedules`, { query });
  }

  /** Crear una tarea. Permission: `servers.manage`. */
  create(id: string, body: { name: string; minute?: string; hour?: string; dayOfMonth?: string; month?: string; dayOfWeek?: string; active?: boolean; onlyWhenOnline?: boolean }): Promise<{ id: string }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/schedules`, { body });
  }

  /** Cambiar o pausar una tarea. Permission: `servers.manage`. */
  update(id: string, scheduleId: string, body?: { name?: string; minute?: string; hour?: string; dayOfMonth?: string; month?: string; dayOfWeek?: string; active?: boolean; onlyWhenOnline?: boolean }): Promise<void> {
    return this.rest.request("PATCH", `/client/servers/${segment(id)}/schedules/${segment(scheduleId)}`, { body });
  }

  /** Borrar una tarea. Permission: `servers.manage`. */
  delete(id: string, scheduleId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}/schedules/${segment(scheduleId)}`);
  }

  /** Ejecutar una tarea ahora. Permission: `servers.manage`. */
  run(id: string, scheduleId: string): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/schedules/${segment(scheduleId)}/execute`);
  }

  /** Añadir una acción a la tarea. Permission: `servers.manage`. */
  addTask(id: string, scheduleId: string, body: { action: "power" | "command" | "backup"; payload?: string; sequenceId?: number; timeOffset?: number; continueOnFailure?: boolean }): Promise<{ id: string }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/schedules/${segment(scheduleId)}/tasks`, { body });
  }

  /** Quitar una acción de la tarea. Permission: `servers.manage`. */
  deleteTask(id: string, scheduleId: string, taskId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}/schedules/${segment(scheduleId)}/tasks/${segment(taskId)}`);
  }
}

export class Databases {
  constructor(protected readonly rest: Rest) {}

  /** Listar bases de datos. Permission: `servers.manage`. */
  list(id: string, query?: { page?: number; limit?: number }): Promise<{ databases: { id: string; database: string; username: string; password: string; host: string; port: number; remote: string; createdAt: string }[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/databases`, { query });
  }

  /** Crear una base de datos. Permission: `servers.manage`. */
  create(id: string): Promise<{ id: string; database: string; username: string; password: string; host: string; port: number }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/databases`);
  }

  /** Cambiar la contraseña. Permission: `servers.manage`. */
  rotatePassword(id: string, databaseId: string, body?: { password?: string }): Promise<{ password: string }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/databases/${segment(databaseId)}/rotate-password`, { body });
  }

  /** Borrar una base de datos. Permission: `servers.manage`. */
  delete(id: string, databaseId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}/databases/${segment(databaseId)}`);
  }
}

export class Domains {
  constructor(protected readonly rest: Rest) {}

  /** Listar los dominios de BoxMine para subdominios. Permission: `servers.read`. */
  shared(): Promise<{ domains: { id: string; domain: string }[] }> {
    return this.rest.request("GET", "/client/shared-domains");
  }

  /** Listar los dominios del servidor. Permission: `servers.read`. */
  list(id: string): Promise<{ enabled: boolean; host: string | null; serverPort: number | null; limit: number; proxies: ({ id: string; domain: string; mode: string; protocol: string; internalPortVar: string; internalPort: number; status: string; createdAt: string; certificate: { expiresAt: string | null; issuing: boolean; error: string | null } | null })[] }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/proxy`);
  }

  /** Conectar un dominio o un subdominio. Permission: `servers.manage`. */
  create(id: string, body: { mode: string; domain?: string; subdomain?: string; sharedDomainId?: string; internalPortVar: string; protocol?: string }): Promise<{ id: string; domain: string }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/proxy`, { body });
  }

  /** Crear el certificado de un dominio propio. Permission: `servers.manage`. */
  createCertificate(id: string, proxyId: string): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/proxy/${segment(proxyId)}/certificate`);
  }

  /** Desconectar un dominio. Permission: `servers.manage`. */
  delete(id: string, proxyId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}/proxy/${segment(proxyId)}`);
  }
}

export class ServerUsers {
  constructor(protected readonly rest: Rest) {}

  /** Listar colaboradores. Permission: `servers.read`. */
  list(id: string, query?: { page?: number; limit?: number }): Promise<{ users: any[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/users`, { query });
  }

  /** Añadir un colaborador. Permission: `servers.manage`. */
  add(id: string, body: { emailOrId: string; permissions: string[] }): Promise<void> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/users`, { body });
  }

  /** Cambiar los permisos de un colaborador. Permission: `servers.manage`. */
  update(id: string, userId: string, body: { permissions: string[] }): Promise<void> {
    return this.rest.request("PUT", `/client/servers/${segment(id)}/users/${segment(userId)}`, { body });
  }

  /** Quitar un colaborador. Permission: `servers.manage`. */
  remove(id: string, userId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}/users/${segment(userId)}`);
  }
}

export class MvpsUsers {
  constructor(protected readonly rest: Rest) {}

  /** Listar con quién se comparte una MVPS. Permission: `mvps.read`. */
  list(id: string): Promise<any> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}/users`);
  }

  /** Compartir una MVPS. Permission: `mvps.manage`. */
  add(id: string, body: { userId: string; permissions: string[] }): Promise<any> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/users`, { body });
  }

  /** Cambiar lo que una persona puede hacer en una MVPS. Permission: `mvps.manage`. */
  update(id: string, userId: string, body: { permissions: string[] }): Promise<any> {
    return this.rest.request("PUT", `/client/mvps/${segment(id)}/users/${segment(userId)}`, { body });
  }

  /** Dejar de compartir una MVPS, o dejar de usar una compartida. Permission: `mvps.manage`. */
  remove(id: string, userId: string): Promise<any> {
    return this.rest.request("DELETE", `/client/mvps/${segment(id)}/users/${segment(userId)}`);
  }
}

export class Content {
  constructor(protected readonly rest: Rest) {}

  /** Buscar en Modrinth. Permission: `servers.read`. */
  search(id: string, query: { type: string; query?: string }): Promise<{ hits: ({ projectId: string; slug: string; title: string; description: string; iconUrl: string | null; downloads: number })[] }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/content/search`, { query });
  }

  /** Listar las versiones compatibles. Permission: `servers.read`. */
  versions(id: string, projectId: string): Promise<{ versions: { id: string; name: string; versionNumber: string; versionType: string; fileName: string }[] }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/content/${segment(projectId)}/versions`);
  }

  /** Listar lo instalado. Permission: `servers.read`. */
  list(id: string): Promise<{ installs: { id: string; projectType: string; projectName: string; versionNumber: string; fileName: string; installedAt: string }[] }> {
    return this.rest.request("GET", `/client/servers/${segment(id)}/content`);
  }

  /** Instalar una versión. Permission: `servers.manage`. */
  install(id: string, body: { projectType: string; projectId: string; projectName: string; versionId: string }): Promise<{ id: string }> {
    return this.rest.request("POST", `/client/servers/${segment(id)}/content/install`, { body });
  }

  /** Desinstalar. Permission: `servers.manage`. */
  uninstall(id: string, installId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/servers/${segment(id)}/content/${segment(installId)}`);
  }
}

export class Mvps {
  constructor(protected readonly rest: Rest) {}

  /** Listar tus MVPS. Permission: `mvps.read`. */
  list(query?: { page?: number; limit?: number }): Promise<{ services: any[]; shared: any[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean }; summary: { active: number; monthlyUsd: string; nextRenewal: string | null } }> {
    return this.rest.request("GET", "/client/mvps", { query });
  }

  /** Ver una MVPS. Permission: `mvps.read`. */
  get(id: string): Promise<{ service: any; access: { role: string; permissions: string[] }; node: any; live: any | null; liveError: string | null }> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}`);
  }

  /** Encender, apagar o reiniciar. Permission: `mvps.power`. */
  power(id: string, body: { action: string }): Promise<{ action: string }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/power`, { body });
  }

  /** Ver el uso de CPU, RAM, disco y red. Permission: `mvps.read`. */
  telemetry(id: string, query?: { minutes?: string }): Promise<{ live: any | null; samples: any[]; traffic: any }> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}/telemetry`, { query });
  }

  /** Abrir la consola. Permission: `mvps.manage`. */
  console(id: string, body?: { kind?: string }): Promise<{ url: string; subprotocol: string; expiresIn: number; kind: string }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/console`, { body });
  }

  /** Entrar o salir del modo rescate. Permission: `mvps.manage`. */
  rescue(id: string, body: { enable: boolean; image?: string }): Promise<{ rescue: boolean; note: string }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/rescue`, { body });
  }

  /** Cambiar la contraseña de un usuario. Permission: `mvps.manage`. */
  setPassword(id: string, body?: { username?: string; password?: string; sshPasswordAuth?: boolean }): Promise<{ username: string; password: string | null }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/password`, { body });
  }

  /** Cambiar las llaves SSH. Permission: `mvps.manage`. */
  setSshKeys(id: string, body?: { keys?: string; replaceKeys?: boolean; passwordAuth?: boolean }): Promise<{ username: string; keysAdded: number; passwordAuth: boolean | null }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/ssh`, { body });
  }

  /** Ver la contraseña inicial. Permission: `mvps.manage`. */
  initialPassword(id: string): Promise<{ username: string | null; password: string }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/initial-password`);
  }

  /** Descartar la contraseña inicial. Permission: `mvps.manage`. */
  discardInitialPassword(id: string): Promise<{ dismissed: boolean }> {
    return this.rest.request("DELETE", `/client/mvps/${segment(id)}/initial-password`);
  }

  /** Listar snapshots. Permission: `mvps.read`. */
  snapshots(id: string): Promise<{ snapshots: any[]; quota: number; used: number }> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}/snapshots`);
  }

  /** Crear un snapshot. Permission: `mvps.manage`. */
  createSnapshot(id: string, body: { name: string; description?: string }): Promise<{ jobId: string; name: string }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/snapshots`, { body });
  }

  /** Volver a un snapshot. Permission: `mvps.manage`. */
  rollbackSnapshot(id: string, name: string): Promise<{ jobId: string }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/snapshots/${segment(name)}/rollback`);
  }

  /** Borrar un snapshot. Permission: `mvps.manage`. */
  deleteSnapshot(id: string, name: string): Promise<{ jobId: string }> {
    return this.rest.request("DELETE", `/client/mvps/${segment(id)}/snapshots/${segment(name)}`);
  }

  /** Ver tus puertos públicos y adónde van. Permission: `mvps.read`. */
  ports(id: string): Promise<{ range: any; allocations: any[]; forwards: any[] }> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}/ports`);
  }

  /** Redirigir un puerto público. Permission: `mvps.manage`. */
  addForward(id: string, body: { publicPort: number; internalPort: number; protocol?: string; description?: string }): Promise<{ forward: any }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/forwards`, { body });
  }

  /** Quitar una redirección. Permission: `mvps.manage`. */
  removeForward(id: string, proto: string, port: string): Promise<{ deleted: boolean }> {
    return this.rest.request("DELETE", `/client/mvps/${segment(id)}/forwards/${segment(proto)}/${segment(port)}`);
  }

  /** Ver avisos de abuso. Permission: `mvps.read`. */
  abuse(id: string): Promise<{ suspended: boolean; suspend_reason: string | null; open_incidents: any[]; remediation: string[] }> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}/abuse`);
  }

  /** Reinstalar el sistema. Permission: `mvps.manage`. */
  reinstall(id: string, body: { osSlug: string; sshKey?: string; password?: string; username?: string }): Promise<{ jobId: string }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/reinstall`, { body });
  }

  /** Seguir un trabajo. Permission: `mvps.read`. */
  job(id: string, jobId: string): Promise<{ status: string; progress: number; error: string | null }> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}/jobs/${segment(jobId)}`);
  }

  /** Ver mejoras disponibles y tus solicitudes. Permission: `mvps.read`. */
  upgrades(id: string): Promise<any> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}/upgrades`);
  }

  /** Pedir una mejora. Permission: `billing.write`. */
  requestUpgrade(id: string, body: { kind: string; addonId?: string; planId?: string; quantity?: number; note?: string }): Promise<{ id: string; label: string; monthlyDeltaUsd: string }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/upgrades`, { body });
  }

  /** Retirar una solicitud de mejora. Permission: `billing.write`. */
  cancelUpgrade(id: string, requestId: string): Promise<{ cancelled: boolean }> {
    return this.rest.request("DELETE", `/client/mvps/${segment(id)}/upgrades/${segment(requestId)}`);
  }

  /** Renovar con tu crédito. Permission: `billing.write`. */
  renewWithCredit(id: string): Promise<{ currentPeriodEnd: string; chargedUsd: string; balanceUsd: string }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/renew-with-credit`);
  }

  /** Cancelar la renovación. Permission: `mvps.manage`. */
  cancelRenewal(id: string): Promise<{ cancelled: boolean; runsUntil: any | null }> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/cancel`);
  }

  /** Ver planes, sistemas y extras. Permission: `billing.read`. */
  catalog(): Promise<{ plans: any[]; os: any[]; addons: any[] }> {
    return this.rest.request("GET", "/client/mvps/catalog");
  }

  /** Ver cómo se puede pagar una MVPS. Permission: `billing.read`. */
  paymentMethods(): Promise<{ methods: any[]; currency: string; taxPercent: number; cycles: any[] }> {
    return this.rest.request("GET", "/client/mvps/payment-methods");
  }

  /** Calcular el precio. Permission: `billing.read`. */
  quote(body: { planId: string; osSlug: string; addons?: { addonId: string; quantity: number }[]; billingCycle?: string }): Promise<{ quote: any }> {
    return this.rest.request("POST", "/client/mvps/quote", { body });
  }

  /** Comprar una MVPS. Permission: `billing.write`. */
  checkout(body: { planId: string; osSlug: string; name: string; addons?: { addonId: string; quantity: number }[]; services?: { id: string; version?: string; local?: boolean }[]; sshKey?: string; licenseKey?: string; method?: string; useCredit?: boolean; billingCycle?: string; password?: string; username?: string; hostname?: string }): Promise<{ orderId: string; checkoutUrl: string | null; method: string; instructions: string | null; quote: any; creditUsd: string; dueUsd: string; payment?: any }> {
    return this.rest.request("POST", "/client/mvps/checkout", { body });
  }

  /** Listar tus pedidos de MVPS. Permission: `billing.read`. */
  orders(): Promise<{ orders: any[] }> {
    return this.rest.request("GET", "/client/mvps/orders");
  }

  /** Cancelar un pedido sin pagar. Permission: `billing.write`. */
  cancelOrder(id: string): Promise<{ cancelled: boolean }> {
    return this.rest.request("POST", `/client/mvps/orders/${segment(id)}/cancel`);
  }
}

export class MvpsServices {
  constructor(protected readonly rest: Rest) {}

  /** Ver qué servicios se pueden instalar. Permission: `mvps.read`. */
  catalog(): Promise<{ services: any[] }> {
    return this.rest.request("GET", "/client/mvps/services");
  }

  /** Listar los servicios instalados. Permission: `mvps.read`. */
  list(id: string): Promise<any> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}/services`);
  }

  /** Instalar un servicio. Permission: `mvps.manage`. */
  install(id: string, body: { id: string; version?: string; port?: number; local?: boolean }): Promise<any> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/services`, { body });
  }

  /** Ver un servicio. Permission: `mvps.read`. */
  get(id: string, name: string): Promise<any> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}/services/${segment(name)}`);
  }

  /** Encender, apagar, reiniciar o actualizar. Permission: `mvps.manage`. */
  action(id: string, name: string, body: { action: string; version?: string }): Promise<any> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/services/${segment(name)}`, { body });
  }

  /** Elegir si arranca con la MVPS. Permission: `mvps.manage`. */
  setAutostart(id: string, name: string, body: { enabled: boolean }): Promise<any> {
    return this.rest.request("POST", `/client/mvps/${segment(id)}/services/${segment(name)}/auto`, { body });
  }

  /** Ver los últimos registros. Permission: `mvps.read`. */
  logs(id: string, name: string): Promise<any> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}/services/${segment(name)}/logs`);
  }

  /** Leer un archivo de configuración. Permission: `mvps.manage`. */
  readFile(id: string, name: string, query: { path: string }): Promise<any> {
    return this.rest.request("GET", `/client/mvps/${segment(id)}/services/${segment(name)}/file`, { query });
  }

  /** Guardar un archivo de configuración. Permission: `mvps.manage`. */
  writeFile(id: string, name: string, body: { path: string; content: string }): Promise<any> {
    return this.rest.request("PUT", `/client/mvps/${segment(id)}/services/${segment(name)}/file`, { body });
  }
}

export class Billing {
  constructor(protected readonly rest: Rest) {}

  /** Ver tu crédito y sus movimientos. Permission: `billing.read`. */
  credits(query?: { limit?: number }): Promise<{ balanceUsd: string; transactions: any[] }> {
    return this.rest.request("GET", "/client/credits", { query });
  }

  /** Recargar crédito. Permission: `billing.write`. */
  topUp(body: { amountUsd: number; method: string; recipientId?: string }): Promise<any> {
    return this.rest.request("POST", "/client/credits/topup", { body });
  }

  /** Listar movimientos de BoxCoins. Permission: `billing.read`. */
  transactions(query?: { page?: number; limit?: number }): Promise<{ transactions: { id: string; userId: string; details: string; change: string; balance: string; createdAt: any }[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", "/client/transactions", { query });
  }

  /** Listar facturas. Permission: `billing.read`. */
  invoices(query?: { page?: number; limit?: number; status?: "pending" | "paid" | "expired" | "refunded" }): Promise<{ invoices: ({ id: string; coins: string; userId: string; status: "pending" | "paid" | "expired" | "refunded"; total: string; paymentId: string | null; paymentLink: string | null; paymentMethod: "general"; createdAt: any; updatedAt: any })[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", "/client/invoices", { query });
  }

  /** Ver una factura. Permission: `billing.read`. */
  invoice(invoice: string): Promise<{ invoice: { id: string; coins: string; userId: string; status: "pending" | "paid" | "expired" | "refunded"; total: string; paymentId: string | null; paymentLink: string | null; paymentMethod: "general"; createdAt: any; updatedAt: any } }> {
    return this.rest.request("GET", `/client/invoices/${segment(invoice)}`);
  }

  /** Ver los métodos de pago. Permission: `billing.read`. */
  paymentMethods(query: { purpose: string; amount?: string; ref?: string }): Promise<any> {
    return this.rest.request("GET", "/client/payments/methods", { query });
  }

  /** Ver un pago. Permission: `billing.read`. */
  payment(id: string): Promise<any> {
    return this.rest.request("GET", `/client/payments/orders/${segment(id)}`);
  }

  /** Enviar el comprobante de un pago. Permission: `billing.write`. */
  sendProof(id: string, body: { content: string; note?: string }): Promise<any> {
    return this.rest.request("POST", `/client/payments/orders/${segment(id)}/proof`, { body });
  }

  /** Ver el comprobante enviado. Permission: `billing.read`. */
  proofFile(id: string): Promise<any> {
    return this.rest.request("GET", `/client/payments/orders/${segment(id)}/proof/file`);
  }

  /** Canjear un cupón. Permission: `billing.write`. */
  redeemVoucher(body: { code: string }): Promise<{ coins: number }> {
    return this.rest.request("POST", "/client/vouchers/redeem", { body });
  }

  /** Ver tus límites y lo que cuesta ampliarlos. Permission: `billing.read`. */
  limits(): Promise<{ limits: { servers: { id: string; type: string; amount: number; price: string; order: number; createdAt: any; updatedAt: any }[]; databases: { id: string; type: string; amount: number; price: string; order: number; createdAt: any; updatedAt: any }[]; proxies: { id: string; type: string; amount: number; price: string; order: number; createdAt: any; updatedAt: any }[] }; current: { servers: number; databases: number; proxies: number }; coins: string }> {
    return this.rest.request("GET", "/client/limits");
  }

  /** Ampliar un límite. Permission: `billing.write`. */
  purchaseLimit(id: string): Promise<{ newCoins: string; newLimit: number }> {
    return this.rest.request("POST", `/client/limits/${segment(id)}/purchase`);
  }

  /** Ver los paquetes de BoxCoins. Permission: `billing.read`. */
  packages(): Promise<{ packages: { id: string; coins: number; price: number; currency: string }[] }> {
    return this.rest.request("GET", "/client/store/packages");
  }

  /** Ver tus suscripciones. Permission: `billing.read`. */
  subscriptions(): Promise<{ url: string }> {
    return this.rest.request("GET", "/client/store/billing");
  }

  /** Comprar un paquete de BoxCoins. Permission: `billing.write`. */
  buyPackage(product: string, body?: { recipientId?: string; method?: string; useCredit?: boolean; ticketId?: string }): Promise<{ url: string; invoiceId?: string; paid?: boolean; payment?: any }> {
    return this.rest.request("POST", `/client/store/${segment(product)}`, { body });
  }
}

export class Games {
  constructor(protected readonly rest: Rest) {}

  /** Ver los planes. Permission: `billing.read`. */
  plans(): Promise<any> {
    return this.rest.request("GET", "/client/games/plans");
  }

  /** Ver los tipos de servidor de Minecraft. Permission: `billing.read`. */
  minecraftTypes(): Promise<any> {
    return this.rest.request("GET", "/client/games/minecraft");
  }

  /** Ver las versiones de un tipo. Permission: `billing.read`. */
  minecraftVersions(type: string): Promise<any> {
    return this.rest.request("GET", `/client/games/minecraft/${segment(type)}`);
  }

  /** Listar tus servicios. Permission: `billing.read`. */
  services(query?: { page?: number; limit?: number }): Promise<any> {
    return this.rest.request("GET", "/client/games/services", { query });
  }

  /** Comprar o renovar un servicio. Permission: `billing.write`. */
  order(body?: { planId?: string; serviceId?: string; serverName?: string; serverType?: string; serverVersion?: string; method?: string; useCredit?: boolean }): Promise<any> {
    return this.rest.request("POST", "/client/games/orders", { body });
  }

  /** Listar tus pedidos. Permission: `billing.read`. */
  orders(): Promise<any> {
    return this.rest.request("GET", "/client/games/orders");
  }

  /** Cancelar un pedido sin pagar. Permission: `billing.write`. */
  cancelOrder(id: string): Promise<{ cancelled: boolean }> {
    return this.rest.request("POST", `/client/games/orders/${segment(id)}/cancel`);
  }

  /** Eliminar un servicio. Permission: `billing.write`. */
  deleteService(id: string, body?: { confirm?: string }): Promise<{ deleted: boolean }> {
    return this.rest.request("DELETE", `/client/games/services/${segment(id)}`, { body });
  }
}

export class Mineshop {
  constructor(protected readonly rest: Rest) {}

  /** MineShop: listar servidores. Permission: `billing.read`. */
  servers(): Promise<{ servers: any[] }> {
    return this.rest.request("GET", "/client/mineshop/servers");
  }

  /** MineShop: ver un servidor y sus paquetes. Permission: `billing.read`. */
  server(slug: string): Promise<{ server: any; packages: any[]; payment: any }> {
    return this.rest.request("GET", `/client/mineshop/servers/${segment(slug)}`);
  }

  /** MineShop: comprobar un jugador. Permission: `billing.read`. */
  checkPlayer(slug: string, name: string): Promise<any> {
    return this.rest.request("GET", `/client/mineshop/servers/${segment(slug)}/player/${segment(name)}`);
  }

  /** MineShop: comprar un paquete. Permission: `billing.write`. */
  order(body: { serverSlug: string; packageId: string; playerName: string; method?: string; useCredit?: boolean }): Promise<any> {
    return this.rest.request("POST", "/client/mineshop/orders", { body });
  }

  /** MineShop: listar tus pedidos. Permission: `billing.read`. */
  orders(query?: { page?: number; limit?: number }): Promise<{ orders: any[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", "/client/mineshop/orders", { query });
  }

  /** MineShop: cancelar un pedido sin pagar. Permission: `billing.write`. */
  cancelOrder(id: string): Promise<{ cancelled: boolean }> {
    return this.rest.request("POST", `/client/mineshop/orders/${segment(id)}/cancel`);
  }
}

export class Social {
  constructor(protected readonly rest: Rest) {}

  /** Listar amigos y solicitudes. Permission: `social.read`. */
  friends(query?: { page?: number; limit?: number }): Promise<{ friends: any[]; incoming: any[]; outgoing: any[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", "/client/social/friends", { query });
  }

  /** Quién te sigue. Permission: `social.read`. */
  followers(query?: { page?: number; limit?: number }): Promise<{ users: any[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", "/client/social/friends/followers", { query });
  }

  /** A quién sigues. Permission: `social.read`. */
  following(query?: { page?: number; limit?: number }): Promise<{ users: any[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", "/client/social/friends/following", { query });
  }

  /** Buscar usuarios por nombre. Permission: `social.read`. */
  searchUsers(query: { q: string }): Promise<{ users: any[] }> {
    return this.rest.request("GET", "/client/social/users/search", { query });
  }

  /** Ver un perfil. Permission: `social.read`. */
  profile(id: string): Promise<any> {
    return this.rest.request("GET", `/client/social/users/${segment(id)}`);
  }

  /** Ver tu perfil como vista previa. Permission: `social.read`. */
  myProfile(): Promise<any> {
    return this.rest.request("GET", "/client/social/users/me/preview");
  }

  /** Aceptar una solicitud. Permission: `social.write`. */
  acceptFriend(userId: string): Promise<void> {
    return this.rest.request("POST", `/client/social/friends/${segment(userId)}/accept`);
  }

  /** Rechazar una solicitud. Permission: `social.write`. */
  declineFriend(userId: string): Promise<void> {
    return this.rest.request("POST", `/client/social/friends/${segment(userId)}/decline`);
  }

  /** Dejar de seguir. Permission: `social.write`. */
  removeFriend(userId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/social/friends/${segment(userId)}`);
  }

  /** Quitar a un seguidor. Permission: `social.write`. */
  removeFollower(userId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/social/friends/${segment(userId)}/follower`);
  }

  /** Listar conversaciones. Permission: `social.read`. */
  conversations(): Promise<any> {
    return this.rest.request("GET", "/client/social/conversations");
  }

  /** Leer mensajes de un grupo. Permission: `social.read`. */
  groupMessages(groupId: string, query?: { before?: string; after?: string }): Promise<any> {
    return this.rest.request("GET", `/client/social/groups/${segment(groupId)}/messages`, { query });
  }

  /** Ver tu privacidad y a quién has bloqueado. Permission: `social.read`. */
  privacy(): Promise<any> {
    return this.rest.request("GET", "/client/social/privacy");
  }

  /** Leer mensajes. Permission: `social.read`. */
  messages(userId: string, query?: { before?: string; after?: string }): Promise<any> {
    return this.rest.request("GET", `/client/social/friends/${segment(userId)}/messages`, { query });
  }

  /** Marcar la conversación como leída. Permission: `social.write`. */
  markRead(userId: string): Promise<any> {
    return this.rest.request("POST", `/client/social/friends/${segment(userId)}/read`);
  }

  /** Avisar «escribiendo…». Permission: `social.write`. */
  typing(userId: string): Promise<any> {
    return this.rest.request("POST", `/client/social/friends/${segment(userId)}/typing`);
  }

  /** Activar los mensajes temporales. Permission: `social.write`. */
  setTimer(userId: string, body: { seconds: number }): Promise<any> {
    return this.rest.request("PUT", `/client/social/friends/${segment(userId)}/timer`, { body });
  }

  /** Borrar ya los mensajes temporales, para los dos. Permission: `social.write`. */
  clearTimed(userId: string): Promise<any> {
    return this.rest.request("DELETE", `/client/social/friends/${segment(userId)}/timer`);
  }

  /** Borrar mensajes solo para ti. Permission: `social.write`. */
  hideMessages(userId: string, body: { ids: string[] }): Promise<any> {
    return this.rest.request("POST", `/client/social/friends/${segment(userId)}/hide`, { body });
  }

  /** Reaccionar a un mensaje. Permission: `social.write`. */
  react(userId: string, messageId: string, body: { emoji: string }): Promise<any> {
    return this.rest.request("POST", `/client/social/friends/${segment(userId)}/messages/${segment(messageId)}/reaction`, { body });
  }

  /** Borrar un mensaje tuyo para los dos. Permission: `social.write`. */
  deleteMessage(userId: string, messageId: string): Promise<any> {
    return this.rest.request("DELETE", `/client/social/friends/${segment(userId)}/messages/${segment(messageId)}`);
  }
}

export class Community {
  constructor(protected readonly rest: Rest) {}

  /** Listar sugerencias. Permission: `social.read`. */
  posts(query?: { page?: number; limit?: number; status?: "in_review" | "planned" | "in_progress" | "completed" | "rejected"; sort?: "votes" | "newest" }): Promise<{ posts: any[]; pagination: { page: number; limit: number; totalPages: number; total: number; hasNext: boolean; hasPrev: boolean }; canViewInternal: boolean }> {
    return this.rest.request("GET", "/client/features/posts", { query });
  }

  /** Publicar una sugerencia. Permission: `social.write`. */
  createPost(body: { title: string; description: string; tags?: string[] }): Promise<{ id: string }> {
    return this.rest.request("POST", "/client/features/posts", { body });
  }

  /** Ver una sugerencia. Permission: `social.read`. */
  post(id: string): Promise<{ post: any; permissions: { canViewInternal: boolean; canChangeStatus: boolean; canDeletePost: boolean; canBan: boolean; canUnban: boolean; canEditPost: boolean; isOwner: boolean; authorBanId: string | null; authorBanReason: string | null } }> {
    return this.rest.request("GET", `/client/features/posts/${segment(id)}`);
  }

  /** Editar tu sugerencia. Permission: `social.write`. */
  updatePost(id: string, body: { title: string; description: string; tags?: string[] }): Promise<void> {
    return this.rest.request("PUT", `/client/features/posts/${segment(id)}`, { body });
  }

  /** Borrar tu sugerencia. Permission: `social.write`. */
  deletePost(id: string): Promise<void> {
    return this.rest.request("DELETE", `/client/features/posts/${segment(id)}`);
  }

  /** Votar. Permission: `social.write`. */
  vote(postId: string): Promise<void> {
    return this.rest.request("POST", `/client/features/posts/${segment(postId)}/vote`);
  }

  /** Quitar tu voto. Permission: `social.write`. */
  unvote(postId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/features/posts/${segment(postId)}/vote`);
  }

  /** Listar comentarios. Permission: `social.read`. */
  comments(postId: string, query?: { page?: number; limit?: number }): Promise<{ comments: any[]; pagination: { page: number; limit: number; totalPages: number; total: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", `/client/features/posts/${segment(postId)}/comments`, { query });
  }

  /** Comentar. Permission: `social.write`. */
  comment(postId: string, body: { content: string; isInternal?: boolean }): Promise<{ id: string }> {
    return this.rest.request("POST", `/client/features/posts/${segment(postId)}/comments`, { body });
  }

  /** Borrar un comentario tuyo. Permission: `social.write`. */
  deleteComment(postId: string, commentId: string): Promise<void> {
    return this.rest.request("DELETE", `/client/features/posts/${segment(postId)}/comments/${segment(commentId)}`);
  }
}

export class Apps {
  constructor(protected readonly rest: Rest) {}

  /** Listar bots de la comunidad. Permission: `social.read`. */
  list(query?: { mine?: string; eggId?: string; page?: number; limit?: number }): Promise<{ bots: ({ id: string; name: string; description: { en?: string; es?: string; "pt-br"?: string; "pt-pt"?: string } | null; githubOwner: string; githubRepo: string; eggId: string; status: string; hasApprovedRelease: boolean; variables: ({ name: string; envVariable: string; description: string | null; defaultValue: string | null; secret: boolean; rules: string | null })[] })[]; pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean } }> {
    return this.rest.request("GET", "/client/bots", { query });
  }

  /** Publicar un bot tuyo. Permission: `social.write`. */
  publish(body: { name: string; description?: { en?: string; es?: string; "pt-br"?: string; "pt-pt"?: string }; githubOwner: string; githubRepo: string; eggId: string; variables: { name: string; envVariable: string; description?: string; defaultValue?: string; secret?: boolean; rules?: string }[] }): Promise<{ id: string }> {
    return this.rest.request("POST", "/client/bots", { body });
  }

  /** Ver los lenguajes que admite un bot. Permission: `social.read`. */
  eggs(): Promise<{ eggs: { id: string; name: string }[] }> {
    return this.rest.request("GET", "/client/bots/eggs");
  }

  /** Instalar un bot en tu servidor. Permission: `servers.manage`. */
  install(botId: string, serverId: string, body: { variables: { envVariable: string; value: string }[] }): Promise<void> {
    return this.rest.request("POST", `/client/bots/${segment(botId)}/servers/${segment(serverId)}/install`, { body });
  }
}

export class Resources {
  readonly apiKey: ApiKey;
  readonly account: Account;
  readonly notifications: Notifications;
  readonly servers: Servers;
  readonly network: Network;
  readonly files: Files;
  readonly backups: Backups;
  readonly schedules: Schedules;
  readonly databases: Databases;
  readonly domains: Domains;
  readonly serverUsers: ServerUsers;
  readonly mvpsUsers: MvpsUsers;
  readonly content: Content;
  readonly mvps: Mvps;
  readonly mvpsServices: MvpsServices;
  readonly billing: Billing;
  readonly games: Games;
  readonly mineshop: Mineshop;
  readonly social: Social;
  readonly community: Community;
  readonly apps: Apps;

  constructor(rest: Rest) {
    this.apiKey = new ApiKey(rest);
    this.account = new Account(rest);
    this.notifications = new Notifications(rest);
    this.servers = new Servers(rest);
    this.network = new Network(rest);
    this.files = new Files(rest);
    this.backups = new Backups(rest);
    this.schedules = new Schedules(rest);
    this.databases = new Databases(rest);
    this.domains = new Domains(rest);
    this.serverUsers = new ServerUsers(rest);
    this.mvpsUsers = new MvpsUsers(rest);
    this.content = new Content(rest);
    this.mvps = new Mvps(rest);
    this.mvpsServices = new MvpsServices(rest);
    this.billing = new Billing(rest);
    this.games = new Games(rest);
    this.mineshop = new Mineshop(rest);
    this.social = new Social(rest);
    this.community = new Community(rest);
    this.apps = new Apps(rest);
  }
}
