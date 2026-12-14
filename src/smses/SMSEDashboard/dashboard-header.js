import ProfileScopeSwitcher from "../../utils/ProfileScopeSwitcher"

export function DashboardHeader({ userName, showScopeSwitcher = true }) {
    return (
      <div className="mb-6 flex items-center justify-between">
        <div>
          {/* <h1 className="text-2xl font-semibold text-[#372C27]">Dashboard</h1>
          <p className="text-[#6B6B6B]">Welcome back, {userName}</p> */}
        </div>
        <div className="flex items-center gap-2">
          {showScopeSwitcher && <ProfileScopeSwitcher />}
          {/* <button className="rounded-md bg-[#9E6E3C] px-4 py-2 text-white hover:bg-[#6B6B6B]">
            View Profile
          </button> */}
        </div>
      </div>
    )
  }