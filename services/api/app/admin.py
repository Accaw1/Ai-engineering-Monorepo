"""Local administrator provisioning; never exposed as an HTTP route."""

import argparse

from . import auth_store
from .auth_models import Role, UserUpdate


def main() -> None:
    parser = argparse.ArgumentParser(description="Promote an existing user to administrator.")
    parser.add_argument("email", help="Email of an existing registered user")
    args = parser.parse_args()
    try:
        user = auth_store.get_user_by_email(args.email)
    except ValueError as exc:
        parser.error(str(exc))
    if user is None:
        parser.error("User not found")
    auth_store.update_user(user.id, UserUpdate(role=Role.ADMIN))
    print(f"Administrator role granted to {user.email}")


if __name__ == "__main__":
    main()
