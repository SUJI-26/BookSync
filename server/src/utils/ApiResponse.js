
export class ApiResponse {
  static success(res, data = null, statusCode = 200) {
    return res.status(statusCode).json({
      success: true,
      data,
    })
  }

  static created(res, data) {
    return this.success(res, data, 201)
  }

  static paginated(res, data, pagination) {
    return res.status(200).json({
      success: true,
      data,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        totalPages: Math.ceil(
          pagination.total / pagination.limit
        ),
      },
    })
  }
}
