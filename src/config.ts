import fs from "fs";
import os from "os";
import path from "path";

export type Config = {
  dbUrl: string;
  currentUserName?: string;
};

function getConfigFilePath(): string {
  return path.join(os.homedir(), ".gatorconfig.json");
}

function writeConfig(cfg: Config): void {
  const raw = {
    db_url: cfg.dbUrl,
    current_user_name: cfg.currentUserName,
  };

  fs.writeFileSync(getConfigFilePath(), JSON.stringify(raw, null, 2));
}

function validateConfig(raw: any): Config {
  return {
    dbUrl: raw.db_url,
    currentUserName: raw.current_user_name,
  };
}

export function readConfig(): Config {
  const raw = JSON.parse(
    fs.readFileSync(getConfigFilePath(), "utf8")
  );
  return validateConfig(raw);
}

export function setUser(username: string): void {
  const cfg = readConfig();
  cfg.currentUserName = username;
  writeConfig(cfg);
}