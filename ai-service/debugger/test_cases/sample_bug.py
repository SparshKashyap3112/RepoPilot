class UserService:

    def get_user(self, user_id):
        users = {
            1: "Sparsh",
            2: "Alex"
        }

        return users[user_id]


service = UserService()

print(service.get_user(3))
