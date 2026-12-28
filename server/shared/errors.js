export class AppError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
  }
}

export function notFound(resource = '记录') {
  return new AppError('NOT_FOUND', `${resource}不存在或已被删除`, 404);
}

export function validate(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError('VALIDATION_ERROR', result.error.issues[0]?.message || '输入格式不正确', 422);
  }
  return result.data;
}
