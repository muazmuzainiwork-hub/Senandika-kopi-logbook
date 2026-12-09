import {DatabaseSync} from 'node:sqlite';
export function localDb(){
 const sqlite=new DatabaseSync(':memory:');
 return {
  prepare(sql){
   let args=[];
   return {bind(...values){args=values;return this;},async first(){return sqlite.prepare(sql).get(...args)||null;},async run(){const r=sqlite.prepare(sql).run(...args);return {meta:{changes:Number(r.changes)}};}};
  },
  async batch(statements){sqlite.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.run());sqlite.exec('COMMIT');return results;}catch(e){sqlite.exec('ROLLBACK');throw e;}}
 };
}
