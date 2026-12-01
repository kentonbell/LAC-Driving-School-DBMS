import { describe, it, expect, vi } from 'vitest';
import { digest, login, register, setLogin } from '../src/auth';
import type { SQL } from '../src/index';
import { emailSuggestion, normalizeEmail, validEmail, validPassword } from '../../shared/email';

describe('Email and password validation', () => {
  it('normalizes addresses, rejects malformed addresses, and allows custom domains', () => {
    expect(normalizeEmail(' Alex@School.CA ')).toBe('alex@school.ca');
    for (const email of ['alex', 'a@@b.com', 'a b@gmail.com', 'a@school', 'a@-school.ca', 'a..b@school.ca'])
      expect(validEmail(email)).toBe(false);
    expect(validEmail('alex+lessons@school.ca')).toBe(true);
  });
  it('suggests common mistakes without rejecting unfamiliar domains', () => {
    expect(emailSuggestion('alex@gmial.com')).toBe('alex@gmail.com');
    expect(emailSuggestion('alex@gmail.con')).toBe('alex@gmail.com');
    expect(emailSuggestion('alex@gmailcom')).toBe('alex@gmail.com');
    expect(emailSuggestion('alex@my-school.ca')).toBeUndefined();
  });
  it('rejects short passwords, null bytes, and bcrypt truncation', () => {
    expect(validPassword('short')).toBe(false);
    expect(validPassword('x'.repeat(73))).toBe(false);
    expect(validPassword('é'.repeat(37))).toBe(false);
    expect(validPassword('a long password\0')).toBe(false);
    expect(validPassword('a long passphrase')).toBe(true);
  });
});

describe('Student registration', () => {
  const details = {firstName:' Alex ',lastName:' Learner ',email:' Alex@School.CA ',phone:' 604 555 0123 ',password:'a long password'};

  it('validates profile details, email, phone, and password before querying SQL', async () => {
    for (const change of [
      {firstName:' '}, {lastName:'x'.repeat(101)}, {firstName:'Alex\0'},
      {email:'invalid'}, {phone:'x'.repeat(51)}, {phone:'604\0'},
      {password:'short'}, {password:'é'.repeat(37)}, {password:'a long password\0'},
    ]) {
      const sql = vi.fn();
      await expect(register(sql as unknown as SQL,{...details,...change},'ip')).rejects.toMatchObject({status:400});
      expect(sql).not.toHaveBeenCalled();
    }
  });

  it('creates a student-only account with a normalized profile and a digested session token', async () => {
    const user = {id:'4',role:'student',name:'Alex Learner'};
    const sql = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([user]);
    const result = await register(sql as unknown as SQL,{...details,role:'admin',studentId:'123'},'ip');
    expect(result.user).toEqual(user);
    expect(result.token).toMatch(/^[a-f0-9]{64}$/);
    const [strings,...values] = sql.mock.calls[1];
    expect(values).toEqual(expect.arrayContaining(['Alex','Learner','alex@school.ca','604 555 0123',await digest(result.token)]));
    expect(values).not.toContain(result.token);
    expect(values).not.toContain('admin');
    expect(values).not.toContain('123');
    expect(strings.join('')).toContain("'student',student_id FROM profile");
    expect(strings.join('')).toContain("crypt(");
    expect(values.some((v: unknown) => typeof v === 'string' && v.startsWith('student-signup:'))).toBe(true);
    expect(sql).toHaveBeenCalledTimes(2);
  });

  it('allows an omitted optional phone number', async () => {
    const sql = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{id:'4',role:'student',name:'Alex Learner'}]);
    await register(sql as unknown as SQL,{...details,phone:undefined},'ip');
    expect(sql.mock.calls[1]).toContain(null);
  });

  it('limits creation attempts by email and IP before inserting a profile', async () => {
    for (const bucket of [
      {key:await digest('register:email:alex@school.ca'),attempts:4},
      {key:await digest('register:ip:ip'),attempts:6},
    ]) {
      const sql = vi.fn().mockResolvedValueOnce([bucket]);
      await expect(register(sql as unknown as SQL,details,'ip')).rejects.toMatchObject({status:429});
      expect(sql).toHaveBeenCalledTimes(1);
    }
  });

  it('reports duplicate credentials without exposing database errors', async () => {
    const sql = vi.fn().mockResolvedValueOnce([]).mockRejectedValueOnce({code:'23505'});
    await expect(register(sql as unknown as SQL,details,'ip')).rejects.toMatchObject({status:409,message:'That email already has a login. Sign in or contact the school for help.'});
  });

  it('never reports success if account creation returns no user', async () => {
    const sql = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    await expect(register(sql as unknown as SQL,details,'ip')).rejects.toMatchObject({status:503});
  });
});
describe('Login service', () => {
  it('does not query SQL for malformed emails', async () => {
    const sql = vi.fn();
    await expect(login(sql as unknown as SQL, {email:'invalid',password:'long password'}, 'ip')).rejects.toMatchObject({status:400});
    expect(sql).not.toHaveBeenCalled();
  });
  it('blocks attempts before checking passwords when the account limit is exceeded', async () => {
    const sql = vi.fn().mockResolvedValue([{key:'other',attempts:51}]);
    await expect(login(sql as unknown as SQL, {email:'a@school.ca',password:'long password'}, 'ip')).rejects.toMatchObject({status:429});
    expect(sql).toHaveBeenCalledTimes(1);
  });
  it('returns the same error for wrong passwords and unknown accounts', async () => {
    const sql = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    await expect(login(sql as unknown as SQL, {email:'a@school.ca',password:'long password'}, 'ip')).rejects.toMatchObject({status:401,message:'Email or password is incorrect.'});
  });
  it('creates a random session and returns the database-derived role', async () => {
    const user = {id:'3',role:'student',name:'Alex'};
    const sql = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([user]);
    const result = await login(sql as unknown as SQL, {email:' A@School.ca ',password:'long password'}, 'ip');
    expect(result.token).toMatch(/^[a-f0-9]{64}$/);
    expect(result.user).toEqual(user);
    expect(sql.mock.calls[1]).toContain('a@school.ca');
  });
  it('verifies a short password provisioned directly in SQL', async () => {
    const user = {id:'3',role:'admin',name:'School administrator'};
    const sql = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([user]);
    const result = await login(sql as unknown as SQL, {email:'admin@lac.com',password:'abcd1234'}, 'ip');
    expect(result.user).toEqual(user);
    expect(sql.mock.calls[1]).toContain('abcd1234');
  });
  it('rejects empty passwords, null bytes, and bcrypt truncation before querying SQL', async () => {
    for (const password of ['', 'abcd\0' , 'x'.repeat(73), 'é'.repeat(37)]) {
      const sql = vi.fn();
      await expect(login(sql as unknown as SQL, {email:'admin@lac.com',password}, 'ip')).rejects.toMatchObject({status:401});
      expect(sql).not.toHaveBeenCalled();
    }
  });
  it('still requires at least 12 characters when setting a password through the app', async () => {
    const sql = vi.fn();
    await expect(setLogin(sql as unknown as SQL,'3','admin@lac.com','abcd1234')).rejects.toMatchObject({status:400});
    expect(sql).not.toHaveBeenCalled();
  });
  it('reports a conflicting login email without exposing SQL errors', async () => {
    const sql = vi.fn().mockRejectedValue({code:'23505'});
    await expect(setLogin(sql as unknown as SQL,'3','a@school.ca','long password')).rejects.toMatchObject({status:409});
  });
});
