"""Local administrator provisioning; never exposed as an HTTP route."""

import argparse
from json import JSONDecodeError

from pydantic import ValidationError

from . import auth_store
from .auth_models import Role, UserUpdate, validate_email


def main() -> None:
    parser = argparse.ArgumentParser(description="Promote an existing user to administrator.")
    parser.add_argument("email", help="Email of an existing registered user")
    args = parser.parse_args()
    try:
        validate_email(args.email)
    except ValueError:
        parser.error("Enter a valid email address")
    try:
        user = auth_store.get_user_by_email(args.email)
    except (OSError, JSONDecodeError, ValidationError):
        parser.exit(1, "Error: Could not read the account database. Check its availability and try again.\n")
    if user is None:
        parser.error("User not found")
    try:
        updated = auth_store.update_user(user.id, UserUpdate(role=Role.ADMIN))
    except (OSError, JSONDecodeError, ValidationError):
        parser.exit(1, "Error: Could not update the account database. Check its availability and try again.\n")
    if updated is None:
        parser.exit(1, "Error: The account no longer exists. Check the account and try again.\n")
    print("Administrator role granted.")


if __name__ == "__main__":
    main()
