// Real SQLite adapter for isolated tests and the local review server. Never connects to Cloudflare.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function localD1(file=':memory:') {
  const sqlite=new DatabaseSync(file);sqlite.exec('PRAGMA foreign_keys=ON');
  sqlite.exec(readFileSync(new URL('../../deploy/storefront/schema.sql',import.meta.url),'utf8'));
  const wrap=(sql,values=[])=>({
    bind(...args){return wrap(sql,args);},
    async first(){return sqlite.prepare(sql).get(...values)||null;},
    async run(){const result=sqlite.prepare(sql).run(...values);return {success:true,meta:{changes:Number(result.changes)}};},
  });
  return {sqlite,prepare:wrap,async batch(statements){sqlite.exec('BEGIN');try{const result=[];for(const statement of statements)result.push(await statement.run());sqlite.exec('COMMIT');return result;}catch(error){sqlite.exec('ROLLBACK');throw error;}},close(){sqlite.close();}};
}
