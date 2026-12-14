"""Error codes and copy. Wording matches Figma "2. States" where a design exists."""


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, action: str):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.action = action

    def body(self) -> dict:
        return {"code": self.code, "message": self.message, "action": self.action}


def too_noisy() -> ApiError:
    return ApiError(
        422,
        "too_noisy",
        "We couldn’t hear your voice clearly. Try a quieter room or move closer to the mic.",
        "Record again",
    )


def too_short(seconds: float, minimum: int) -> ApiError:
    s = int(seconds)
    unit = "second" if s == 1 else "seconds"
    return ApiError(
        422,
        "too_short",
        f"We need at least {minimum} seconds of you talking. Yours was {s} {unit}.",
        "Record again",
    )


def too_long(maximum: int) -> ApiError:
    return ApiError(422, "too_long", f"Keep your sample under {maximum} seconds.", "Record again")


def bad_file() -> ApiError:
    return ApiError(
        415,
        "bad_file",
        "Please upload a WAV, MP3, or M4A file under 20 MB.",
        "Choose another file",
    )


def empty_text() -> ApiError:
    return ApiError(
        422, "empty_text", "Type a sentence in English for your voice to read.", "Focus text box"
    )


def text_too_long(length: int, maximum: int) -> ApiError:
    return ApiError(
        422,
        "text_too_long",
        f"Keep it under {maximum} characters so it finishes in time. You’re at {length}.",
        "Shorten text",
    )


def busy() -> ApiError:
    return ApiError(
        503,
        "busy",
        "A lot of people are trying this right now. Try again in a moment.",
        "Try again",
    )


def voice_expired() -> ApiError:
    return ApiError(
        404,
        "voice_expired",
        "We only keep voices for a short time. Record yours again to continue.",
        "Record again",
    )


def job_not_found() -> ApiError:
    return ApiError(
        404,
        "job_not_found",
        "We only keep results for a short time. Make a new one to hear it again.",
        "Start again",
    )


def generation_failed() -> ApiError:
    return ApiError(
        500, "generation_failed", "Something broke while making your audio.", "Try again"
    )


def transcription_failed() -> ApiError:
    return ApiError(
        500, "transcription_failed", "Something broke while listening to you.", "Try again"
    )


def bad_request() -> ApiError:
    return ApiError(422, "bad_request", "That request wasn’t valid.", "Try again")
